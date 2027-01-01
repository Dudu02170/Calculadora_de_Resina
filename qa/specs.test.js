import { Key } from 'selenium-webdriver';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { scenario, assert, By, until } from './support.js';
const inputs = async (p, values) => { for (const [id,value] of Object.entries(values)) await p.fill('#'+id,value); };
const result = p => p.text('#uso-result-value');
const shapes = [
  ['rc', {'rc-l':10,'rc-w':10,'rc-h':1}, '0,110'],
  ['cc', {'cc-d':10,'cc-h':1}, '0,086'],
  ['rcoat', {'rcoat-l':10,'rcoat-w':10,'rcoat-t':1}, '0,011'],
  ['ccoat', {'ccoat-d':10,'ccoat-t':1}, '0,009'],
  ['sph', {'sph-d':10}, '0,576'],
  ['hsph', {'hsph-d':10}, '0,288']
];
for (const [shape, values, expected] of shapes) {
  scenario('volume em kg: ' + shape, async p => {
    await p.open('/calc.html');
    await p.click('label[for="calc-shape-'+shape+'"]');
    await inputs(p,values);
    await p.waitText('#uso-result-value',expected);
    assert.match(await result(p), /kg/);
  });
}
scenario('dimensao ausente ou zero nao produz massa', async p => {
  await p.open('/calc.html');
  await inputs(p,{'rc-l':10,'rc-w':10});
  assert.equal(await result(p),'—');
  await p.fill('#rc-h','0');
  assert.equal(await result(p),'—');
});
scenario('dimensao negativa nao produz massa', async p => {
  await p.open('/calc.html');
  await inputs(p,{'rc-l':-10,'rc-w':10,'rc-h':1});
  assert.equal(await result(p),'—');
});
scenario('densidade altera a massa calculada', async p => {
  await p.open('/calc.html');
  await inputs(p,{'rc-l':10,'rc-w':10,'rc-h':1,'uso-density':1.2});
  await p.waitText('#uso-result-value','0,120');
});
scenario('componentes 2 para 1 totalizam 300g', async p => {
  await p.open('/calc.html');
  await p.click('label[for="calc-mode-comp"]');
  await p.fill('#comp-total',300);
  const amounts=await p.driver.findElements(By.css('#comp-result .calc-amt'));
  assert.equal(amounts.length,2);
  assert.match(await amounts[0].getText(),/^200,0 g/);
  assert.match(await amounts[1].getText(),/^100,0 g/);
  await p.waitText('#comp-result','300,0');
});
scenario('preset 3 para 1 divide 400g em 300 e 100', async p => {
  await p.open('/calc.html');
  await p.click('label[for="calc-mode-comp"]');
  await p.fill('#comp-total',400);
  await p.click('.preset-btn[data-ra="3"]');
  const amounts=await p.driver.findElements(By.css('#comp-result .calc-amt'));
  assert.match(await amounts[0].getText(),/^300,0 g/);
  assert.match(await amounts[1].getText(),/^100,0 g/);
});
scenario('componentes em kg respeitam tres decimais', async p => {
  await p.open('/calc.html');
  await p.click('label[for="calc-mode-comp"]');
  await p.fill('#comp-total',3);
  await p.select('#comp-unit','kg');
  await p.waitText('#comp-result','2,000 kg');
  await p.waitText('#comp-result','1,000 kg');
});
scenario('proporcao zero exige preenchimento valido', async p => {
  await p.open('/calc.html');
  await p.click('label[for="calc-mode-comp"]');
  await inputs(p,{'comp-total':300,'comp-ra':0});
  await p.waitText('#comp-result','Preencha a proporção');
});

const otherPresets = [
  // Independent, exact batch weights from the label ratios.
  [100, 50, 300, '200,0 g (66.7%)', '100,0 g (33.3%)'],
  [100, 45, 145, '100,0 g (69.0%)', '45,0 g (31.0%)'],
  [100, 44, 144, '100,0 g (69.4%)', '44,0 g (30.6%)'],
  [100, 42, 142, '100,0 g (70.4%)', '42,0 g (29.6%)']
];
for (const [a, b, total, expectedA, expectedB] of otherPresets) {
  scenario('preset ' + a + ':' + b + ' atualiza campos, massas e percentuais', async p => {
    await p.open('/calc.html');
    await p.click('label[for="calc-mode-comp"]');
    await inputs(p, {'comp-total': total, 'comp-ra': 7, 'comp-rb': 3});
    await p.click('.preset-btn[data-ra="' + a + '"][data-rb="' + b + '"]');
    assert.equal(await (await p.element('#comp-ra')).getAttribute('value'), String(a));
    assert.equal(await (await p.element('#comp-rb')).getAttribute('value'), String(b));
    const amounts = await p.driver.findElements(By.css('#comp-result .calc-amt'));
    assert.equal(amounts.length, 2);
    assert.equal(await amounts[0].getText(), expectedA);
    assert.equal(await amounts[1].getText(), expectedB);
    await p.waitText('#comp-result', total.toFixed(1).replace('.', ','));
  });
}
for (const field of ['comp-total', 'comp-rb']) {
  scenario(field + ' invalido remove resultados anteriores e permite recalcular', async p => {
    await p.open('/calc.html');
    await p.click('label[for="calc-mode-comp"]');
    await p.fill('#comp-total', 300);
    await p.waitText('#comp-result', '200,0 g');
    for (const invalid of [0, -1, '']) {
      await p.fill('#' + field, invalid);
      await p.waitText('#comp-result', 'Preencha a proporção e a quantidade.');
      assert.equal((await p.driver.findElements(By.css('#comp-result .calc-amt'))).length, 0,
        field + '=' + JSON.stringify(invalid) + ' deve remover massas obsoletas');
      await p.fill('#' + field, field === 'comp-total' ? 300 : 1);
      await p.waitText('#comp-result', '200,0 g');
      const amounts = await p.driver.findElements(By.css('#comp-result .calc-amt'));
      assert.equal(amounts.length, 2);
      assert.equal(await amounts[0].getText(), '200,0 g (66.7%)');
      assert.equal(await amounts[1].getText(), '100,0 g (33.3%)');
    }
  });
}

scenario('trocar formatos limpa resultado incompleto e preserva medidas ao voltar',async p=>{
 await p.open('/calc.html');
 let previous=null;
 for(const [shape,values,expected] of shapes){
  await p.click('label[for="calc-shape-'+shape+'"]');
  assert.equal(await (await p.element('#fields-'+shape)).isDisplayed(),true);
  if(previous){
   assert.equal(await (await p.driver.findElement(By.css('#fields-'+previous))).isDisplayed(),false,
    'campos do formato anterior devem ficar ocultos');
  }
  assert.equal(await result(p),'—','formato sem medidas não deve mostrar a massa anterior');
  await inputs(p,values);await p.waitText('#uso-result-value',expected);
  previous=shape;
 }
 await p.click('label[for="calc-shape-rc"]');
 await p.waitText('#uso-result-value','0,110');
 for(const [id,value] of Object.entries(shapes[0][1])){
  assert.equal(await (await p.element('#'+id)).getAttribute('value'),String(value));
 }
});
scenario('alternar modos preserva medidas e proporcao sem cruzar resultados',async p=>{
 await p.open('/calc.html');await inputs(p,{'rc-l':10,'rc-w':10,'rc-h':1});
 await p.waitText('#uso-result-value','0,110');
 await p.click('label[for="calc-mode-comp"]');await p.fill('#comp-total',300);
 await p.click('.preset-btn[data-ra="3"][data-rb="1"]');
 const componentAmounts=async()=>Promise.all((await p.driver.findElements(By.css('#comp-result .calc-amt'))).map(e=>e.getText()));
 assert.deepEqual(await componentAmounts(),['225,0 g (75.0%)','75,0 g (25.0%)']);
 await p.click('label[for="calc-mode-uso"]');await p.waitText('#uso-result-value','0,110');
 await p.fill('#rc-h',2);await p.waitText('#uso-result-value','0,220');
 await p.click('label[for="calc-mode-comp"]');
 assert.equal(await (await p.element('#comp-total')).getAttribute('value'),'300');
 assert.equal(await (await p.element('#comp-ra')).getAttribute('value'),'3');
 assert.equal(await (await p.element('#comp-rb')).getAttribute('value'),'1');
 assert.deepEqual(await componentAmounts(),['225,0 g (75.0%)','75,0 g (25.0%)'],
  'alterar medidas do molde não deve mudar a divisão dos componentes');
 await p.click('label[for="calc-mode-uso"]');await p.waitText('#uso-result-value','0,220');
 assert.equal(await (await p.element('#rc-h')).getAttribute('value'),'2');
});

const equivalentDepths=[
 // Rectangle: 100 cm³. Circle: 50*pi cm³. Expected masses rounded to 0.001 kg.
 ['retangular','rc',{'rc-l':20,'rc-w':10,'rc-h':0.5},'rcoat',{'rcoat-l':20,'rcoat-w':10,'rcoat-t':5},
  [[1,'0,100'],[1.1,'0,110'],[1.2,'0,120']]],
 ['circular','cc',{'cc-d':20,'cc-h':0.5},'ccoat',{'ccoat-d':20,'ccoat-t':5},
  [[1,'0,157'],[1.1,'0,173'],[1.2,'0,188']]]
];
for(const [name,mold,moldValues,coat,coatValues,densities] of equivalentDepths){
 scenario('0,5 cm e 5 mm produzem a mesma massa no formato '+name,async p=>{
  await p.open('/calc.html');
  for(const [density,expected] of densities){
   await p.click('label[for="calc-shape-'+mold+'"]');
   await inputs(p,{...moldValues,'uso-density':density});
   assert.match(await p.text('#fields-'+mold),/\(cm\)/i,'moldagem deve identificar medidas em cm');
   await p.waitText('#uso-result-value',expected);
   const molded=await result(p);assert.match(molded,/kg/);
   await p.click('label[for="calc-shape-'+coat+'"]');await inputs(p,coatValues);
   assert.match(await p.text('#fields-'+coat),/\(mm\)/i,'revestimento deve identificar espessura em mm');
   await p.waitText('#uso-result-value',expected);
   assert.equal(await result(p),molded,'conversão cm/mm divergente com densidade '+density);
  }
 });
}

const storageKey='colmeia.resina.simulations.v1';
async function clickSave(p){await p.click('#save-sim');await p.driver.wait(()=>p.driver.executeScript('return !document.getElementById("save-sim").disabled'),10000);}
const savedItems=p=>p.driver.executeScript('return JSON.parse(localStorage.getItem(arguments[0])||"null")',storageKey);
for(const [shape,values,expected] of shapes){
 scenario('salva e restaura simulacao do formato '+shape,async p=>{
  await p.open('/calc.html');await p.click('label[for="calc-shape-'+shape+'"]');await inputs(p,values);
  if(shape==='rc')await p.fill('#uso-density',1.2);
  const name=shape==='rc'?'<span id="qa-sim-name">Projeto & QA</span>':'Projeto '+shape+' QA';
  await p.fill('#sim-name',name);await clickSave(p);await p.waitText('#sim-feedback','Simulação salva');
  assert.equal(await p.text('#sim-list strong'),name);
  assert.equal(await p.driver.executeScript('return document.getElementById("qa-sim-name")'),null);
  const stored=await savedItems(p);assert.equal(stored.version,1);assert.equal(stored.items.length,1);
  assert.equal(stored.items[0].snapshot.shape,'calc-shape-'+shape);
  await p.driver.navigate().refresh();await p.click('[data-sim-restore]');
  assert.equal(await (await p.element('#sim-name')).getAttribute('value'),name);
  for(const [id,value] of Object.entries(values))assert.equal(await (await p.element('#'+id)).getAttribute('value'),String(value));
  await p.waitText('#uso-result-value',shape==='rc'?'0,120':expected);
  assert.equal(await (await p.element('#uso-density')).getAttribute('value'),shape==='rc'?'1.2':'1.1');
  assert.equal(await p.driver.executeScript('return document.getElementById(arguments[0]).checked','calc-shape-'+shape),true);
 });
}
for(const unit of ['g','ml','kg']){
 scenario('restaura componentes na unidade '+unit+' sem alterar molde',async p=>{
  await p.open('/calc.html');await inputs(p,{'rc-l':12,'rc-w':10,'rc-h':1});
  await p.click('label[for="calc-mode-comp"]');await p.click('.preset-btn[data-ra="3"]');
  await p.fill('#comp-total',unit==='kg'?4:400);await p.select('#comp-unit',unit);
  await p.fill('#sim-name','Mistura QA');await clickSave(p);await p.waitText('#sim-feedback','Simulação salva');
  assert.equal(await (await p.element('#comp-ra')).getAttribute('value'),'3');assert.equal(await (await p.element('#comp-rb')).getAttribute('value'),'1');
  assert.equal((await savedItems(p)).items.length,1);
  await p.driver.navigate().refresh();await inputs(p,{'rc-l':12,'rc-w':10,'rc-h':1});await p.click('label[for="calc-mode-comp"]');
  await p.fill('#comp-total',999);await p.select('#comp-unit',unit==='g'?'kg':'g');await p.click('.preset-btn[data-ra="100"][data-rb="45"]');
  await p.click('label[for="calc-mode-uso"]');await p.click('[data-sim-restore]');
  assert.equal(await p.driver.executeScript('return document.getElementById("calc-mode-comp").checked'),true);
  assert.equal(await (await p.element('#comp-ra')).getAttribute('value'),'3');assert.equal(await (await p.element('#comp-rb')).getAttribute('value'),'1');
  assert.equal(await (await p.element('#comp-unit')).getAttribute('value'),unit);
  const amounts=await p.driver.findElements(By.css('#comp-result .calc-amt'));
  assert.match(await amounts[0].getText(),unit==='kg'?/^3,000 kg/:new RegExp('^300,0 '+unit));
  assert.match(await amounts[1].getText(),unit==='kg'?/^1,000 kg/:new RegExp('^100,0 '+unit));
  await p.click('label[for="calc-mode-uso"]');assert.equal(await (await p.element('#rc-l')).getAttribute('value'),'12');
 });
}
scenario('recusa salvar resultado invalido ou obsoleto e recupera apos correcao',async p=>{
 await p.open('/calc.html');await clickSave(p);await p.waitText('#sim-feedback','Preencha valores válidos');assert.equal(await savedItems(p),null);
 await inputs(p,{'rc-l':10,'rc-w':10,'rc-h':1});await p.fill('#rc-h',0);await clickSave(p);assert.equal(await savedItems(p),null);
 await p.fill('#rc-h',1);await clickSave(p);assert.equal((await savedItems(p)).items.length,1);
 await p.click('label[for="calc-mode-comp"]');await clickSave(p);await p.waitText('#sim-feedback','Preencha valores válidos');
 assert.equal((await savedItems(p)).items.length,1);assert.equal((await savedItems(p)).items[0].name,'Moldagem retangular');
});
scenario('remocao confirmada preserva outra simulacao e campos atuais',async p=>{
 await p.open('/calc.html');await inputs(p,{'rc-l':10,'rc-w':10,'rc-h':1});await p.fill('#sim-name','Primeira QA');await clickSave(p);
 await p.fill('#rc-l',20);await p.fill('#sim-name','Segunda QA');await clickSave(p);
 const before=await savedItems(p);await p.click('[data-sim-remove]');await (await p.driver.wait(until.alertIsPresent(),10000)).dismiss();assert.deepEqual(await savedItems(p),before);
 await p.click('[data-sim-remove]');await p.alert(/Remover a simulação/);await p.driver.wait(()=>p.driver.executeScript('return !document.getElementById("save-sim").disabled'),10000);await p.waitText('#sim-feedback','Simulação removida');
 assert.equal(await (await p.element('#rc-l')).getAttribute('value'),'20');assert.deepEqual((await savedItems(p)).items,[before.items[1]]);
 await p.driver.navigate().refresh();assert.equal(await p.text('#sim-list strong'),'Primeira QA');
});
scenario('falha de armazenamento preserva lista e permite nova tentativa',async p=>{
 await p.open('/calc.html');await inputs(p,{'rc-l':10,'rc-w':10,'rc-h':1});await p.fill('#sim-name','Original QA');await clickSave(p);const before=await savedItems(p);
 await p.fill('#rc-l',20);await p.fill('#sim-name','Nova QA');
 await p.driver.executeScript('window.__qaSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException("Quota QA","QuotaExceededError")}');
 await clickSave(p);await p.waitText('#sim-feedback','Não foi possível salvar');assert.deepEqual(await savedItems(p),before);
 assert.equal(await p.text('#sim-list strong'),'Original QA');assert.equal(await (await p.element('#rc-l')).getAttribute('value'),'20');
 await p.driver.executeScript('Storage.prototype.setItem=window.__qaSetItem');await clickSave(p);assert.equal((await savedItems(p)).items.length,2);
});
scenario('dados corrompidos nao sao sobrescritos e calculadora continua funcionando',async p=>{
 await p.open('/calc.html');await p.driver.executeScript('localStorage.setItem(arguments[0],"{invalido")',storageKey);await p.driver.navigate().refresh();
 await p.waitText('#sim-feedback','Os dados armazenados não foram alterados');await inputs(p,{'rc-l':10,'rc-w':10,'rc-h':1});await p.waitText('#uso-result-value','0,110');
 await clickSave(p);assert.equal(await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),'{invalido');
});
scenario('limite de dez simulacoes nao descarta registros anteriores',async p=>{
 await p.open('/calc.html');await inputs(p,{'rc-l':10,'rc-w':10,'rc-h':1});
 for(let i=1;i<=10;i++){await p.fill('#sim-name','Projeto QA '+i);await clickSave(p);}
 const before=await savedItems(p);assert.equal(before.items.length,10);assert.equal(new Set(before.items.map(x=>x.id)).size,10);
 await p.fill('#sim-name','Excedente QA');await clickSave(p);await p.waitText('#sim-feedback','Limite de 10');assert.deepEqual(await savedItems(p),before);
});

const comparisonRows=p=>p.driver.executeScript('return Array.from(document.querySelectorAll("#compare-result tbody tr"),r=>Array.from(r.children,c=>c.textContent))');
async function saveNamed(p,name){await p.fill('#sim-name',name);await clickSave(p);await p.waitText('#sim-feedback','Simulação salva');}
async function chooseComparison(p,first,second){await p.select('#compare-first',first);await p.select('#compare-second',second);await p.click('#compare-sim');}
const currentCalculation=p=>p.driver.executeScript('return Array.from(document.querySelectorAll(".uso-in,.comp-in,input[name=calc-mode],input[name=calc-shape]"),e=>[e.id,e.value,e.checked])');
scenario('compara moldagem e revestimento com medidas densidade e massa sem gravar',async p=>{
 await p.open('/calc.html');await inputs(p,{'rc-l':10,'rc-w':10,'rc-h':0.5,'uso-density':1.2});await saveNamed(p,'<span id="qa-comparison-name">Molde QA</span>');
 await p.click('label[for="calc-shape-rcoat"]');await inputs(p,{'rcoat-l':10,'rcoat-w':10,'rcoat-t':5,'uso-density':1.1});await saveNamed(p,'Revestimento QA');
 const before=await savedItems(p),fields=await currentCalculation(p),first=before.items[1].id,second=before.items[0].id;
 await chooseComparison(p,first,second);await p.waitText('#compare-feedback','Comparação pronta');
 assert.deepEqual(await comparisonRows(p),[
  ['Formato','Moldagem retangular','Revestimento retangular'],['Medidas','10 cm × 10 cm × 0.5 cm','10 cm × 10 cm × 5 mm'],
  ['Densidade','1,2 g/ml','1,1 g/ml'],['Quantidade','0,060 kg','0,055 kg']
 ]);
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("#qa-comparison-name").length'),0);
 const headers=await p.driver.executeScript('return Array.from(document.querySelectorAll("#compare-result thead th"),e=>e.textContent)');
 assert.deepEqual(headers,['Dados','<span id="qa-comparison-name">Molde QA</span>','Revestimento QA']);
 assert.deepEqual(await savedItems(p),before);assert.deepEqual(await currentCalculation(p),fields);
});
for(const unit of ['g','ml','kg']){
 scenario('compara componentes em '+unit+' com proporcoes e totais independentes',async p=>{
  await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');await p.select('#comp-unit',unit);
  await p.fill('#comp-total',unit==='kg'?3:300);await saveNamed(p,'Mistura 2:1 QA');
  await p.click('.preset-btn[data-ra="3"]');await p.fill('#comp-total',unit==='kg'?4:400);await saveNamed(p,'Mistura 3:1 QA');
  const before=await savedItems(p),fields=await currentCalculation(p);
  await chooseComparison(p,before.items[1].id,before.items[0].id);
  const expected=unit==='kg'?['3,000','4,000','2,000','3,000','1,000']:['300,0','400,0','200,0','300,0','100,0'];
  assert.deepEqual(await comparisonRows(p),[
   ['Proporção A:B','2:1','3:1'],['Total',expected[0]+' '+unit,expected[1]+' '+unit],
   ['Componente A',expected[2]+' '+unit,expected[3]+' '+unit],['Componente B',expected[4]+' '+unit,expected[4]+' '+unit]
  ]);
  assert.deepEqual(await savedItems(p),before);assert.deepEqual(await currentCalculation(p),fields);
 });
}
scenario('comparacao recusa selecao incompleta mesmo registro modos e unidades distintos',async p=>{
 await p.open('/calc.html');await p.click('#compare-sim');await p.waitText('#compare-feedback','Escolha duas simulações salvas');
 await inputs(p,{'rc-l':10,'rc-w':10,'rc-h':1});await saveNamed(p,'Uso QA');
 await p.click('label[for="calc-mode-comp"]');await p.fill('#comp-total',300);await saveNamed(p,'Gramas QA');
 await p.select('#comp-unit','kg');await p.fill('#comp-total',3);await saveNamed(p,'Quilos QA');
 const before=await savedItems(p),[kg,g,uso]=before.items;
 await chooseComparison(p,g.id,g.id);await p.waitText('#compare-feedback','simulações diferentes');assert.deepEqual(await comparisonRows(p),[]);
 await chooseComparison(p,uso.id,g.id);await p.waitText('#compare-feedback','mesmo modo');assert.deepEqual(await comparisonRows(p),[]);
 await chooseComparison(p,g.id,kg.id);await p.waitText('#compare-feedback','mesma unidade');assert.deepEqual(await comparisonRows(p),[]);
 assert.deepEqual(await savedItems(p),before);
});
scenario('trocar selecao e remover registro limpa comparacao obsoleta sem alterar campos',async p=>{
 await p.open('/calc.html');await inputs(p,{'rc-l':10,'rc-w':10,'rc-h':1});await saveNamed(p,'Primeira QA');
 await p.fill('#rc-l',20);await saveNamed(p,'Segunda QA');const before=await savedItems(p),fields=await currentCalculation(p),[second,first]=before.items;
 await chooseComparison(p,first.id,second.id);assert.equal((await comparisonRows(p)).length,4);
 await p.select('#compare-second',first.id);assert.deepEqual(await comparisonRows(p),[]);
 await chooseComparison(p,first.id,second.id);await p.click('[data-sim-remove="'+first.id+'"]');await (await p.driver.wait(until.alertIsPresent(),10000)).dismiss();
 assert.equal((await comparisonRows(p)).length,4);assert.deepEqual(await savedItems(p),before);
 await p.click('[data-sim-remove="'+first.id+'"]');await p.alert(/Remover a simulação/);await p.driver.wait(()=>p.driver.executeScript('return !document.getElementById("save-sim").disabled'),10000);
 assert.deepEqual(await comparisonRows(p),[]);assert.equal(await (await p.element('#compare-first')).getAttribute('value'),'');
 assert.equal(await (await p.element('#compare-second')).getAttribute('value'),second.id);
 assert.deepEqual((await savedItems(p)).items,[second]);assert.deepEqual(await currentCalculation(p),fields);
});

async function prepareProject(p,name,length){await inputs(p,{'rc-l':length,'rc-w':10,'rc-h':1});await p.fill('#sim-name',name);}
async function waitSaveIdle(p){await p.driver.wait(()=>p.driver.executeScript('return !document.getElementById("save-sim").disabled'),10000);}
scenario('aba desatualizada preserva gravacoes externas ao salvar e remover',async p=>{
 await p.open('/calc.html');const a=await p.driver.getWindowHandle();await prepareProject(p,'Projeto A QA',10);
 await p.driver.switchTo().newWindow('tab');await p.open('/calc.html');const b=await p.driver.getWindowHandle();await prepareProject(p,'Projeto B QA',20);
 await p.driver.switchTo().window(a);await clickSave(p);const first=await savedItems(p);assert.equal(first.items.length,1);
 await p.driver.switchTo().window(b);await clickSave(p);await p.waitText('#sim-feedback','alterada em outra aba');
 assert.deepEqual(await savedItems(p),first);assert.equal(await (await p.element('#rc-l')).getAttribute('value'),'20');assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Projeto B QA');
 await clickSave(p);const both=await savedItems(p);assert.equal(both.items.length,2);assert.deepEqual(both.items[1],first.items[0]);
 await p.driver.switchTo().window(a);await p.click('[data-sim-remove]');await p.alert(/Remover a simulação/);await waitSaveIdle(p);await p.waitText('#sim-feedback','alterada em outra aba');
 assert.deepEqual(await savedItems(p),both);assert.equal(await (await p.element('#rc-l')).getAttribute('value'),'10');
 await p.click('[data-sim-remove="'+first.items[0].id+'"]');await p.alert(/Remover a simulação/);await waitSaveIdle(p);
 assert.deepEqual((await savedItems(p)).items,[both.items[0]]);
});
scenario('duas abas aguardam bloqueio real e nao sobrescrevem escrita simultanea',async p=>{
 await p.open('/calc.html');const a=await p.driver.getWindowHandle();await prepareProject(p,'Primeira aba QA',10);
 assert.equal(await p.driver.executeScript('return typeof navigator.locks?.request'),'function');
 await p.driver.switchTo().newWindow('tab');await p.open('/calc.html');const b=await p.driver.getWindowHandle();await prepareProject(p,'Segunda aba QA',20);
 try{
  await p.driver.switchTo().window(a);
  // Real browser lock held by the test, not a replacement for the application's lock API.
  await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaReleaseLock=resolve}))',storageKey);
  await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaReleaseLock==="function"'),10000);
  await p.click('#save-sim');await p.waitText('#save-sim','Salvando...');assert.equal(await (await p.element('#save-sim')).isEnabled(),false);
  await p.click('#save-sim');assert.equal(await savedItems(p),null);
  await p.driver.switchTo().window(b);await p.click('#save-sim');await p.waitText('#save-sim','Salvando...');assert.equal(await savedItems(p),null);
  await p.driver.switchTo().window(a);await p.driver.executeScript('window.__qaReleaseLock()');await waitSaveIdle(p);await p.waitText('#sim-feedback','Simulação salva');
  await p.driver.switchTo().window(b);await waitSaveIdle(p);await p.waitText('#sim-feedback','alterada em outra aba');
  assert.equal((await savedItems(p)).items.length,1);assert.equal((await savedItems(p)).items[0].name,'Primeira aba QA');
  assert.equal(await (await p.element('#rc-l')).getAttribute('value'),'20');await clickSave(p);
  assert.equal((await savedItems(p)).items.length,2);assert.equal(new Set((await savedItems(p)).items.map(x=>x.id)).size,2);
 }finally{await p.driver.switchTo().window(a);await p.driver.executeScript('if(window.__qaReleaseLock)window.__qaReleaseLock()');}
});
scenario('sem API de bloqueio ainda detecta copia desatualizada antes de gravar',async p=>{
 await p.open('/calc.html');const a=await p.driver.getWindowHandle();await prepareProject(p,'Original QA',10);await clickSave(p);
 await p.driver.executeScript('Object.defineProperty(navigator,"locks",{value:undefined,configurable:true})');
 await p.driver.switchTo().newWindow('tab');await p.open('/calc.html');await p.driver.executeScript('Object.defineProperty(navigator,"locks",{value:undefined,configurable:true})');
 await prepareProject(p,'Outro QA',20);await clickSave(p);const external=await savedItems(p);assert.equal(external.items.length,2);
 await p.driver.switchTo().window(a);await prepareProject(p,'Terceiro QA',30);await clickSave(p);await p.waitText('#sim-feedback','alterada em outra aba');assert.deepEqual(await savedItems(p),external);
 await clickSave(p);assert.equal((await savedItems(p)).items.length,3);assert.deepEqual((await savedItems(p)).items.slice(1),external.items);
});

async function downloadCopy(p,expected){
 const before=new Set(await readdir(p.downloadDir));let file;
 await p.click('#sim-export');await p.waitText('#sim-feedback','Download solicitado');
 await p.driver.wait(async()=>{
  for(const name of await readdir(p.downloadDir)){
   if(before.has(name)||!name.endsWith('.json'))continue;
   const path=join(p.downloadDir,name);
   try{if(await readFile(path,'utf8')===expected){file=path;return true;}}catch{}
  }
  return false;
 },10000,'cópia JSON concluída pelo navegador');
 return file;
}
scenario('copia local baixa arquivo real sem alterar simulacoes ou formulario',async p=>{
 await p.open('/calc.html');await p.click('#sim-export');await p.waitText('#sim-feedback','Não há dados armazenados');assert.deepEqual(await readdir(p.downloadDir),[]);
 await prepareProject(p,'Projeto cópia QA',10);await clickSave(p);
 const raw=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),fields=await currentCalculation(p);
 const file=await downloadCopy(p,raw);assert.equal(await readFile(file,'utf8'),raw);
 assert.equal(await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),raw);assert.deepEqual(await currentCalculation(p),fields);
});
scenario('copia dados invalidos e reinicia somente apos confirmacao preservando campos',async p=>{
 await p.open('/calc.html');const raw='{dados inválidos QA\n';
 await p.driver.executeScript('localStorage.setItem(arguments[0],arguments[1]);localStorage.setItem("qa-other","Preservar QA")',storageKey,raw);await p.driver.navigate().refresh();
 await p.waitText('#sim-feedback','Os dados armazenados não foram alterados');await prepareProject(p,'Rascunho QA',10);const fields=await currentCalculation(p);
 const file=await downloadCopy(p,raw);await p.click('#sim-reset');const dialog=await p.driver.wait(until.alertIsPresent(),10000);assert.match(await dialog.getText(),/registros armazenados serão apagados/);await dialog.dismiss();
 assert.equal(await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),raw);assert.deepEqual(await currentCalculation(p),fields);
 await p.click('#sim-reset');await p.alert(/Reiniciar a lista salva/);await waitSaveIdle(p);await p.waitText('#sim-feedback','Lista reiniciada');
 assert.deepEqual(await savedItems(p),{version:1,items:[]});assert.deepEqual(await currentCalculation(p),fields);
 assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Rascunho QA');
 assert.equal(await p.driver.executeScript('return localStorage.getItem("qa-other")'),'Preservar QA');assert.equal(await readFile(file,'utf8'),raw);
 assert.equal(await p.driver.executeScript('return document.getElementById("sim-reset").hidden'),true);
 await clickSave(p);assert.equal((await savedItems(p)).items.length,1);assert.equal((await savedItems(p)).items[0].name,'Rascunho QA');
});
scenario('recuperacao antiga nao apaga lista corrigida em outra aba',async p=>{
 await p.open('/calc.html');await p.driver.executeScript('localStorage.setItem(arguments[0],"{quebrado QA")',storageKey);await p.driver.navigate().refresh();
 await p.waitText('#sim-feedback','Os dados armazenados não foram alterados');await prepareProject(p,'Aba antiga QA',10);const a=await p.driver.getWindowHandle(),fields=await currentCalculation(p);
 await p.driver.switchTo().newWindow('tab');await p.open('/calc.html');await p.click('#sim-reset');await p.alert(/Reiniciar a lista salva/);await waitSaveIdle(p);
 await prepareProject(p,'Recuperada QA',20);await clickSave(p);const current=await savedItems(p);assert.equal(current.items.length,1);
 await p.driver.switchTo().window(a);await p.click('#sim-reset');await p.alert(/Reiniciar a lista salva/);await waitSaveIdle(p);await p.waitText('#sim-feedback','alterada em outra aba');
 assert.deepEqual(await savedItems(p),current);assert.deepEqual(await currentCalculation(p),fields);
 assert.equal(await p.driver.executeScript('return document.getElementById("sim-reset").hidden'),true);
});


const importItem=(id='import-qa',name='Importada QA')=>({id,name,snapshot:{mode:'uso',shape:'calc-shape-rc',values:[10,10,1],density:1.1}});
const copyPayload=items=>JSON.stringify({version:1,items});
async function chooseCopy(p,raw){
 const file=join(p.downloadDir,'entrada-qa.json');await writeFile(file,raw,'utf8');
 await (await p.element('#sim-import-file')).sendKeys(file);return file;
}
async function importChosen(p,count=1){await p.click('#sim-import');await p.alert(new RegExp('Adicionar '+count+' simulação'));await waitSaveIdle(p);await p.waitText('#sim-feedback','Cópia importada');}
async function assertLocalUnchanged(p,raw,fields){assert.equal(await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),raw);assert.deepEqual(await currentCalculation(p),fields);}
scenario('importa copia realmente baixada preservando registros e sem duplicar ao repetir',async p=>{
 await p.open('/calc.html');await prepareProject(p,'<img id="qa-import-html">Molde QA',10);await clickSave(p);
 await p.click('label[for="calc-mode-comp"]');await inputs(p,{'comp-ra':100,'comp-rb':50,'comp-total':300});await p.select('#comp-unit','ml');await saveNamed(p,'Mistura QA');
 const original=await savedItems(p),raw=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),file=await downloadCopy(p,raw);
 for(let i=0;i<2;i++){await p.click('[data-sim-remove]');await p.alert(/Remover a simulação/);await waitSaveIdle(p);}
 await p.click('label[for="calc-mode-uso"]');await prepareProject(p,'Atual QA',20);await clickSave(p);const current=await savedItems(p);
 await p.fill('#rc-l',30);const fields=await currentCalculation(p);
 await (await p.element('#sim-import-file')).sendKeys(file);await importChosen(p,2);
 assert.deepEqual((await savedItems(p)).items,[...original.items,...current.items]);assert.deepEqual(await currentCalculation(p),fields);assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Atual QA');
 assert.equal((await p.driver.findElements(By.css('#qa-import-html'))).length,0);
 const imported=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey);
 await (await p.element('#sim-import-file')).sendKeys(file);await p.click('#sim-import');await waitSaveIdle(p);await p.waitText('#sim-feedback','Nenhuma simulação nova');await assertLocalUnchanged(p,imported,fields);
 await p.click('[data-sim-restore="'+original.items[1].id+'"]');await p.waitText('#uso-result-value','0,110');
 await p.click('[data-sim-restore="'+original.items[0].id+'"]');await p.waitText('#comp-result','200,0 ml');await p.waitText('#comp-result','100,0 ml');
});
scenario('importacao sem arquivo vazia ou cancelada mantem dados e permite tentar novamente',async p=>{
 await p.open('/calc.html');await p.click('#sim-import');await p.waitText('#sim-feedback','Escolha uma cópia JSON');
 await prepareProject(p,'Atual QA',20);await clickSave(p);const raw=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),fields=await currentCalculation(p);
 await chooseCopy(p,copyPayload([]));await p.click('#sim-import');await waitSaveIdle(p);await p.waitText('#sim-feedback','Nenhuma simulação nova');await assertLocalUnchanged(p,raw,fields);
 const copy=copyPayload([importItem()]);await chooseCopy(p,copy);await p.click('#sim-import');const a=await p.driver.wait(until.alertIsPresent(),10000);assert.match(await a.getText(),/registros atuais e os campos serão mantidos/);await a.dismiss();await p.waitText('#sim-feedback','Importação cancelada');await assertLocalUnchanged(p,raw,fields);
 await chooseCopy(p,copy);await importChosen(p);assert.equal((await savedItems(p)).items.length,2);
});
const invalidCopies=[
 ['JSON quebrado','{invalido QA'],
 ['versao desconhecida',JSON.stringify({version:2,items:[importItem()]})],
 ['identificadores repetidos',copyPayload([importItem(),importItem()])],
 ['dimensao textual',copyPayload([importItem('ok'),{...importItem(),snapshot:{...importItem().snapshot,values:['10',10,1]}}])],
 ['formato desconhecido',copyPayload([importItem('ok'),{...importItem(),snapshot:{...importItem().snapshot,shape:'desconhecido'}}])]
];
for(const [name,copy] of invalidCopies)scenario('importacao atomica recusa '+name,async p=>{
 await p.open('/calc.html');await prepareProject(p,'Atual QA',20);await clickSave(p);const raw=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),fields=await currentCalculation(p);
 await chooseCopy(p,copy);await p.click('#sim-import');await waitSaveIdle(p);await p.waitText('#sim-feedback','cópia inválida ou ilegível');await assertLocalUnchanged(p,raw,fields);
 assert.equal(await (await p.element('#sim-import-file')).getAttribute('value'),'');
});
scenario('importacao aceita limite de tamanho e recusa arquivo maior sem modificar lista',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Atual QA',20);await clickSave(p);const raw=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),fields=await currentCalculation(p);
 await chooseCopy(p,copyPayload([importItem()])+' '.repeat(131073));await p.click('#sim-import');await p.waitText('#sim-feedback','limite de 128 KiB');await assertLocalUnchanged(p,raw,fields);
 const valid=copyPayload([importItem()]);await chooseCopy(p,valid+' '.repeat(131072-Buffer.byteLength(valid,'utf8')));await importChosen(p);assert.equal((await savedItems(p)).items.length,2);
});
scenario('importacao respeita dez registros sem descarte nem adicao parcial',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Atual QA',20);await clickSave(p);
 await chooseCopy(p,copyPayload(Array.from({length:9},(_,i)=>importItem('qa-'+i))));await importChosen(p,9);assert.equal((await savedItems(p)).items.length,10);
 const raw=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),fields=await currentCalculation(p);
 await chooseCopy(p,copyPayload([importItem('excedente')]));await p.click('#sim-import');await waitSaveIdle(p);await p.waitText('#sim-feedback','ultrapassaria o limite de 10');await assertLocalUnchanged(p,raw,fields);
});
scenario('id existente com conteudo diferente recusa toda copia preservando original',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Atual QA',20);await clickSave(p);const item=(await savedItems(p)).items[0],raw=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),fields=await currentCalculation(p);
 await chooseCopy(p,copyPayload([importItem('novo'),{...item,name:'Outro nome QA'}]));await p.click('#sim-import');await waitSaveIdle(p);await p.waitText('#sim-feedback','Conflito de identificação');await assertLocalUnchanged(p,raw,fields);
});
scenario('falha de gravacao da importacao mantem lista e permite reenviar arquivo',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Atual QA',20);await clickSave(p);const raw=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),fields=await currentCalculation(p),copy=copyPayload([importItem()]);
 await p.driver.executeScript('window.__qaSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException("QA quota","QuotaExceededError")}');
 await chooseCopy(p,copy);await p.click('#sim-import');await p.alert(/Adicionar 1 simulação/);await waitSaveIdle(p);await p.waitText('#sim-feedback','Não foi possível salvar');await assertLocalUnchanged(p,raw,fields);
 await p.driver.executeScript('Storage.prototype.setItem=window.__qaSetItem');await chooseCopy(p,copy);await importChosen(p);assert.equal((await savedItems(p)).items.length,2);
});
scenario('importacao usa lock real recusa aba antiga e preserva escrita externa antes do retry',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Aba A QA',10);await clickSave(p);const a=await p.driver.getWindowHandle(),fields=await currentCalculation(p),copy=copyPayload([importItem()]);await chooseCopy(p,copy);
 await p.driver.switchTo().newWindow('tab');await p.open('/calc.html');await prepareProject(p,'Aba B QA',20);await clickSave(p);const external=await savedItems(p);
 await p.driver.switchTo().window(a);await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaImportRelease=resolve}))',storageKey);await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaImportRelease==="function"'),10000);
 try{
  await p.click('#sim-import');await p.alert(/Adicionar 1 simulação/);await p.waitText('#sim-feedback','Salvando simulações');
  assert.equal(await (await p.element('#sim-import')).isEnabled(),false);assert.equal(await (await p.element('#sim-import-file')).isEnabled(),false);assert.deepEqual(await savedItems(p),external);
  await p.driver.executeScript('window.__qaImportRelease()');await waitSaveIdle(p);await p.waitText('#sim-feedback','alterada em outra aba');assert.deepEqual(await savedItems(p),external);assert.deepEqual(await currentCalculation(p),fields);
  await chooseCopy(p,copy);await importChosen(p);assert.deepEqual((await savedItems(p)).items,[importItem(),...external.items]);
 }finally{await p.driver.executeScript('if(window.__qaImportRelease)window.__qaImportRelease()');}
});
scenario('importacao nao substitui armazenamento atual corrompido',async p=>{
 await p.open('/calc.html');await p.driver.executeScript('localStorage.setItem(arguments[0],"{original invalido QA")',storageKey);await p.driver.navigate().refresh();await prepareProject(p,'Rascunho QA',20);const fields=await currentCalculation(p);
 await chooseCopy(p,copyPayload([importItem()]));await p.click('#sim-import');await p.waitText('#sim-feedback','reinicie a lista inválida antes de importar');await assertLocalUnchanged(p,'{original invalido QA',fields);
});
scenario('importacao guarda somente entradas reconhecidas e recalcula resultados',async p=>{
 await p.open('/calc.html');const item={...importItem(),result:999,snapshot:{...importItem().snapshot,result:999,extra:'<img id="qa-import-extra">'}};
 await chooseCopy(p,copyPayload([item]));await importChosen(p);assert.deepEqual((await savedItems(p)).items,[importItem()]);await p.click('[data-sim-restore]');await p.waitText('#uso-result-value','0,110');assert.equal((await p.driver.findElements(By.css('#qa-import-extra'))).length,0);
});

async function renameTo(p,id,name){await p.click('[data-sim-rename="'+id+'"]');await p.alert(/Novo nome da simulação/,name);await waitSaveIdle(p);}
scenario('renomeia simulacao sem duplicar ou alterar campos valores e ordem',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Primeira QA',10);await clickSave(p);await prepareProject(p,'Segunda QA',20);await clickSave(p);
 const before=await savedItems(p),[second,first]=before.items;
 await chooseComparison(p,first.id,second.id);await p.waitText('#compare-feedback','Comparação pronta');
 await p.fill('#rc-l',30);await p.fill('#sim-name','Rascunho atual QA');const fields=await currentCalculation(p),name='<span id="qa-rename-html">Molde & QA</span>';
 await renameTo(p,first.id,'  '+name+'  ');await p.waitText('#sim-feedback','Simulação renomeada');
 assert.deepEqual((await savedItems(p)).items,[second,{...first,name}]);assert.deepEqual(await currentCalculation(p),fields);assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Rascunho atual QA');
 assert.equal((await p.driver.findElements(By.css('#qa-rename-html'))).length,0);assert.equal((await p.driver.findElements(By.css('#compare-result table'))).length,0);
 await p.click('#compare-sim');await p.waitText('#compare-result',name);assert.match(await result(p),/0,330\s*kg/);
 await p.driver.navigate().refresh();assert.deepEqual((await savedItems(p)).items,[second,{...first,name}]);await p.click('[data-sim-restore="'+first.id+'"]');await p.waitText('#uso-result-value','0,110');assert.equal(await (await p.element('#sim-name')).getAttribute('value'),name);
});
scenario('renomeacao aceita sessenta caracteres e recusa vazio excesso cancelamento e nome igual',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original QA',10);await clickSave(p);const id=(await savedItems(p)).items[0].id,raw=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),fields=await currentCalculation(p);
 await p.click('[data-sim-rename]');const a=await p.driver.wait(until.alertIsPresent(),10000);assert.match(await a.getText(),/Novo nome/);await a.dismiss();await p.waitText('#sim-feedback','Renomeação cancelada');await assertLocalUnchanged(p,raw,fields);
 for(const name of ['   ','N'.repeat(61)]){await renameTo(p,id,name);await p.waitText('#sim-feedback','Informe um nome de 1 a 60');await assertLocalUnchanged(p,raw,fields);}
 await renameTo(p,id,'Original QA');await p.waitText('#sim-feedback','Nome mantido');await assertLocalUnchanged(p,raw,fields);
 const name='N'.repeat(60);await renameTo(p,id,name);await p.waitText('#sim-feedback','Simulação renomeada');assert.equal((await savedItems(p)).items[0].name,name);assert.deepEqual(await currentCalculation(p),fields);
});
scenario('erro ao renomear mantem nome anterior e permite tentar novamente',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original QA',10);await clickSave(p);const id=(await savedItems(p)).items[0].id,raw=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),fields=await currentCalculation(p);
 await p.driver.executeScript('window.__qaRenameSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException("QA quota","QuotaExceededError")}');
 await renameTo(p,id,'Renomeada QA');await p.waitText('#sim-feedback','Não foi possível salvar');await assertLocalUnchanged(p,raw,fields);assert.equal(await p.text('#sim-list strong'),'Original QA');
 await p.driver.executeScript('Storage.prototype.setItem=window.__qaRenameSetItem');await renameTo(p,id,'Renomeada QA');await p.waitText('#sim-feedback','Simulação renomeada');assert.equal((await savedItems(p)).items[0].name,'Renomeada QA');assert.deepEqual(await currentCalculation(p),fields);
});
scenario('renomeacao aguarda lock e nao sobrescreve nome alterado por outra aba',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original QA',10);await clickSave(p);const a=await p.driver.getWindowHandle(),id=(await savedItems(p)).items[0].id,fields=await currentCalculation(p);
 await p.driver.switchTo().newWindow('tab');await p.open('/calc.html');await renameTo(p,id,'Nome da aba B QA');await p.waitText('#sim-feedback','Simulação renomeada');const external=await savedItems(p);
 await p.driver.switchTo().window(a);await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaRenameRelease=resolve}))',storageKey);await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaRenameRelease==="function"'),10000);
 try{
  await p.click('[data-sim-rename]');await p.alert(/Novo nome/,'Nome da aba A QA');await p.waitText('#sim-feedback','Salvando simulações');assert.equal(await (await p.element('[data-sim-rename]')).isEnabled(),false);assert.deepEqual(await savedItems(p),external);
  await p.driver.executeScript('window.__qaRenameRelease()');await waitSaveIdle(p);await p.waitText('#sim-feedback','alterada em outra aba');assert.deepEqual(await savedItems(p),external);assert.deepEqual(await currentCalculation(p),fields);
  await renameTo(p,id,'Nome revisado QA');await p.waitText('#sim-feedback','Simulação renomeada');assert.deepEqual((await savedItems(p)).items,[{...external.items[0],name:'Nome revisado QA'}]);assert.deepEqual(await currentCalculation(p),fields);
 }finally{await p.driver.executeScript('if(window.__qaRenameRelease)window.__qaRenameRelease()');}
});

async function watchRefreshWrites(p){
 await p.driver.executeScript(`window.__qaRefreshWrites=[];for(const method of ['setItem','removeItem','clear']){
  const original=Storage.prototype[method];Storage.prototype[method]=function(...args){
   if(this===localStorage)window.__qaRefreshWrites.push({method,args});return original.apply(this,args);
  };
 }`);
}
async function assertRefreshReadOnly(p,fields,name){
 assert.deepEqual(await currentCalculation(p),fields);
 assert.equal(await (await p.element('#sim-name')).getAttribute('value'),name);
 assert.deepEqual(await p.driver.executeScript('return window.__qaRefreshWrites'),[]);
}
scenario('atualizar lista busca inclusao renomeacao e remocao externas sem perder rascunho',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Primeira QA',10);await clickSave(p);await prepareProject(p,'Segunda QA',20);await clickSave(p);
 const a=await p.driver.getWindowHandle(),[second,first]=(await savedItems(p)).items;
 await chooseComparison(p,first.id,second.id);assert.equal((await comparisonRows(p)).length,4);
 await p.click('label[for="calc-mode-comp"]');await inputs(p,{'comp-ra':3,'comp-rb':1,'comp-total':400});
 await p.click('label[for="calc-mode-uso"]');await prepareProject(p,'Rascunho QA',30);
 const fields=await currentCalculation(p);
 await p.driver.switchTo().newWindow('tab');await p.open('/calc.html');
 await renameTo(p,first.id,'Primeira externa QA');await p.click('[data-sim-remove="'+second.id+'"]');await p.alert(/Remover a simulação/);await waitSaveIdle(p);
 await prepareProject(p,'Terceira externa QA',40);await clickSave(p);const external=await savedItems(p);
 await p.driver.switchTo().window(a);await watchRefreshWrites(p);
 await p.click('#sim-refresh');await p.waitText('#sim-feedback','Lista atualizada');
 assert.deepEqual(await savedItems(p),external);await assertRefreshReadOnly(p,fields,'Rascunho QA');
 const names=await p.driver.findElements(By.css('#sim-list strong'));
 assert.deepEqual(await Promise.all(names.map(e=>e.getText())),['Terceira externa QA','Primeira externa QA']);
 assert.deepEqual(await comparisonRows(p),[]);
 assert.equal(await (await p.element('#compare-first')).getAttribute('value'),first.id);
 assert.equal(await (await p.element('#compare-second')).getAttribute('value'),'');
 await chooseComparison(p,first.id,external.items[0].id);await p.waitText('#compare-result','Primeira externa QA');
 await assertRefreshReadOnly(p,fields,'Rascunho QA');
 // A leitura atualiza também a revisão conhecida: a próxima gravação pode acrescentar sem sobrescrever.
 await clickSave(p);await p.waitText('#sim-feedback','Simulação salva');
 const saved=await savedItems(p);assert.equal(saved.items.length,3);assert.deepEqual(saved.items.slice(1),external.items);
 assert.equal(saved.items[0].name,'Rascunho QA');
});
scenario('atualizar lista detecta dado invalido recuperacao externa e chave removida sem escrever',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original QA',10);await clickSave(p);
 const a=await p.driver.getWindowHandle(),raw=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey);
 await prepareProject(p,'Rascunho QA',30);const fields=await currentCalculation(p);
 await p.driver.executeScript('localStorage.setItem("qa.refresh.other","preservar")');
 await p.driver.switchTo().newWindow('tab');await p.open('/calc.html');const b=await p.driver.getWindowHandle();
 await p.driver.executeScript('localStorage.setItem(arguments[0],"{invalido QA")',storageKey);
 await p.driver.switchTo().window(a);await watchRefreshWrites(p);await p.click('#sim-refresh');
 await p.waitText('#sim-feedback','Os dados armazenados não foram alterados');
 assert.equal(await p.driver.executeScript('return document.getElementById("sim-reset").hidden'),false);
 assert.equal((await p.driver.findElements(By.css('[data-sim-restore]'))).length,0);
 await assertRefreshReadOnly(p,fields,'Rascunho QA');
 await p.driver.switchTo().window(b);await p.driver.executeScript('localStorage.setItem(arguments[0],arguments[1])',storageKey,raw);
 await p.driver.switchTo().window(a);await p.click('#sim-refresh');await p.waitText('#sim-feedback','Lista atualizada');
 assert.equal(await p.text('#sim-list strong'),'Original QA');assert.equal(await p.driver.executeScript('return document.getElementById("sim-reset").hidden'),true);
 await p.driver.switchTo().window(b);await p.driver.executeScript('localStorage.removeItem(arguments[0])',storageKey);
 await p.driver.switchTo().window(a);await p.click('#sim-refresh');await p.waitText('#sim-list','Nenhuma simulação salva.');
 assert.equal(await savedItems(p),null);assert.equal(await p.driver.executeScript('return localStorage.getItem("qa.refresh.other")'),'preservar');
 await assertRefreshReadOnly(p,fields,'Rascunho QA');
});
scenario('erro de leitura ao atualizar lista preserva dados e permite tentar novamente',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original QA',10);await clickSave(p);const original=await savedItems(p);
 await prepareProject(p,'Rascunho QA',30);const fields=await currentCalculation(p);await watchRefreshWrites(p);
 await p.driver.executeScript(`window.__qaRefreshGetItem=Storage.prototype.getItem;const protectedKey=arguments[0];Storage.prototype.getItem=function(key){
  if(this===localStorage&&key===protectedKey)throw new DOMException('QA leitura','SecurityError');
  return window.__qaRefreshGetItem.apply(this,arguments);
 };`,storageKey);
 // A falha simulada se limita à chave da calculadora.
 await p.click('#sim-refresh');await p.waitText('#sim-feedback','Os dados armazenados não foram alterados');
 assert.equal(await p.driver.executeScript('return document.getElementById("sim-reset").hidden'),true);
 await assertRefreshReadOnly(p,fields,'Rascunho QA');
 await p.driver.executeScript('Storage.prototype.getItem=window.__qaRefreshGetItem');
 await p.click('#sim-refresh');await p.waitText('#sim-feedback','Lista atualizada');assert.deepEqual(await savedItems(p),original);
 await assertRefreshReadOnly(p,fields,'Rascunho QA');
});
scenario('atualizar lista fica bloqueado durante gravacao sob lock real',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Escrita QA',10);
 await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaRefreshRelease=resolve}))',storageKey);
 await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaRefreshRelease==="function"'),10000);
 try{
  await p.click('#save-sim');await p.waitText('#save-sim','Salvando...');
  assert.equal(await (await p.element('#sim-refresh')).isEnabled(),false);assert.equal(await savedItems(p),null);
  await p.driver.executeScript('window.__qaRefreshRelease()');await waitSaveIdle(p);
  assert.equal(await (await p.element('#sim-refresh')).isEnabled(),true);
  const raw=await savedItems(p),fields=await currentCalculation(p);await watchRefreshWrites(p);
  await p.click('#sim-refresh');await p.waitText('#sim-feedback','Lista atualizada');assert.deepEqual(await savedItems(p),raw);
  await assertRefreshReadOnly(p,fields,'Escrita QA');
 }finally{await p.driver.executeScript('if(window.__qaRefreshRelease)window.__qaRefreshRelease()');}
});

async function updateCurrent(p,id){
 await p.click('[data-sim-update="'+id+'"]');await p.alert(/Atualizar a simulação/);await waitSaveIdle(p);
}
scenario('atualiza entradas de uso na lista cheia sem duplicar nem alterar nome ordem e rascunho',async p=>{
 await p.open('/calc.html');const items=Array.from({length:10},(_,i)=>importItem('update-'+i,'Molde '+i+' QA'));
 await chooseCopy(p,copyPayload(items));await importChosen(p,10);await chooseComparison(p,items[0].id,items[1].id);
 await p.click('label[for="calc-shape-rcoat"]');await inputs(p,{'rcoat-l':20,'rcoat-w':10,'rcoat-t':5,'uso-density':1.2});await p.fill('#sim-name','Rascunho mantido QA');
 const fields=await currentCalculation(p),expected={...items[0],snapshot:{mode:'uso',shape:'calc-shape-rcoat',values:[20,10,5],density:1.2}};
 await updateCurrent(p,items[0].id);await p.waitText('#sim-feedback','Simulação atualizada');
 assert.deepEqual((await savedItems(p)).items,[expected,...items.slice(1)]);assert.deepEqual(await currentCalculation(p),fields);
 assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Rascunho mantido QA');assert.deepEqual(await comparisonRows(p),[]);
 await p.click('#compare-sim');await p.waitText('#compare-result','0,120 kg');
 await p.driver.navigate().refresh();await p.click('[data-sim-restore="'+items[0].id+'"]');await p.waitText('#uso-result-value','0,120');
 assert.equal(await (await p.element('#sim-name')).getAttribute('value'),items[0].name);
});
scenario('atualiza proporcao total e unidade dos componentes preservando o outro modo',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Uso QA',20);await clickSave(p);
 await p.click('label[for="calc-mode-comp"]');await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});await p.fill('#sim-name','Mistura QA');await clickSave(p);
 const before=await savedItems(p),[comp,uso]=before.items;
 await inputs(p,{'comp-ra':3,'comp-rb':1,'comp-total':4});await p.select('#comp-unit','kg');await p.fill('#sim-name','Outro rascunho QA');const fields=await currentCalculation(p);
 const expected={...comp,snapshot:{mode:'comp',a:3,b:1,total:4,unit:'kg'}};
 await updateCurrent(p,comp.id);await p.waitText('#sim-feedback','Simulação atualizada');assert.deepEqual((await savedItems(p)).items,[expected,uso]);assert.deepEqual(await currentCalculation(p),fields);
 await p.driver.navigate().refresh();await p.click('[data-sim-restore="'+comp.id+'"]');await p.waitText('#comp-result','3,000 kg');await p.waitText('#comp-result','1,000 kg');
 assert.deepEqual((await savedItems(p)).items,[expected,uso]);
});
scenario('atualizacao recusa modo diferente invalido cancelamento e falha de escrita permite retry',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original QA',10);await clickSave(p);const id=(await savedItems(p)).items[0].id;
 const raw=await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey);
 await p.click('[data-sim-update]');await p.waitText('#sim-feedback','Cálculo mantido');assert.equal(await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),raw);
 await p.click('label[for="calc-mode-comp"]');await p.fill('#comp-total',300);await p.click('[data-sim-update]');await p.waitText('#sim-feedback','mesmo modo');assert.equal(await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),raw);
 await p.click('label[for="calc-mode-uso"]');await p.fill('#rc-l',0);await p.click('[data-sim-update]');await p.waitText('#sim-feedback','Preencha valores válidos');assert.equal(await p.driver.executeScript('return localStorage.getItem(arguments[0])',storageKey),raw);
 await prepareProject(p,'Rascunho QA',30);const fields=await currentCalculation(p);
 await p.click('[data-sim-update]');await (await p.driver.wait(until.alertIsPresent(),10000)).dismiss();await p.waitText('#sim-feedback','Atualização cancelada');await assertLocalUnchanged(p,raw,fields);
 await p.driver.executeScript('window.__qaUpdateSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException("QA quota","QuotaExceededError")}');
 await updateCurrent(p,id);await p.waitText('#sim-feedback','Não foi possível salvar');await assertLocalUnchanged(p,raw,fields);
 await p.driver.executeScript('Storage.prototype.setItem=window.__qaUpdateSetItem');await updateCurrent(p,id);await p.waitText('#sim-feedback','Simulação atualizada');
 assert.deepEqual((await savedItems(p)).items[0].snapshot.values,[30,10,1]);assert.deepEqual(await currentCalculation(p),fields);
});
scenario('atualizacao aguarda lock real e recusa sobrescrever alteracao externa',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original QA',10);await clickSave(p);const a=await p.driver.getWindowHandle(),id=(await savedItems(p)).items[0].id;
 await prepareProject(p,'Rascunho A QA',30);const fields=await currentCalculation(p);
 await p.driver.switchTo().newWindow('tab');await p.open('/calc.html');await prepareProject(p,'Rascunho B QA',20);await updateCurrent(p,id);await p.waitText('#sim-feedback','Simulação atualizada');const external=await savedItems(p);
 await p.driver.switchTo().window(a);await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaUpdateRelease=resolve}))',storageKey);await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaUpdateRelease==="function"'),10000);
 try{
  await p.click('[data-sim-update]');await p.alert(/Atualizar a simulação/);await p.waitText('#save-sim','Salvando...');
  assert.equal(await (await p.element('[data-sim-update]')).isEnabled(),false);assert.deepEqual(await savedItems(p),external);
  await p.driver.executeScript('window.__qaUpdateRelease()');await waitSaveIdle(p);await p.waitText('#sim-feedback','alterada em outra aba');assert.deepEqual(await savedItems(p),external);assert.deepEqual(await currentCalculation(p),fields);
  await updateCurrent(p,id);await p.waitText('#sim-feedback','Simulação atualizada');assert.deepEqual((await savedItems(p)).items,[{...external.items[0],snapshot:{...external.items[0].snapshot,values:[30,10,1]}}]);assert.deepEqual(await currentCalculation(p),fields);
 }finally{await p.driver.executeScript('if(window.__qaUpdateRelease)window.__qaUpdateRelease()');}
});

async function componentAmounts(p){
 const amounts=await p.driver.findElements(By.css('#comp-result .calc-amt'));return Promise.all(amounts.map(e=>e.getText()));
}
scenario('proporcoes grandes equivalentes a um para um calculam nas tres unidades',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 for(const [unit,total,expected] of [['g',300,'150,0 g'],['ml',400,'200,0 ml'],['kg',3,'1,500 kg']]){
  await inputs(p,{'comp-ra':'1e308','comp-rb':'1e308','comp-total':total});await p.select('#comp-unit',unit);
  assert.deepEqual(await componentAmounts(p),[expected+' (50.0%)',expected+' (50.0%)']);
  await p.waitText('#comp-result','Total A + B');assert.equal(await savedItems(p),null);
 }
});
scenario('proporcao com produto intermediario grande salva restaura e compara resultados equivalentes',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Molde mantido QA',10);await p.click('label[for="calc-mode-comp"]');
 await inputs(p,{'comp-ra':'3e307','comp-rb':'1e307','comp-total':400});await saveNamed(p,'Escala grande QA');
 const big=(await savedItems(p)).items[0];assert.deepEqual(big.snapshot,{mode:'comp',a:3e307,b:1e307,total:400,unit:'g'});
 assert.deepEqual(await componentAmounts(p),['300,0 g (75.0%)','100,0 g (25.0%)']);
 await inputs(p,{'comp-ra':3,'comp-rb':1,'comp-total':400});await saveNamed(p,'Escala normal QA');
 const before=await savedItems(p),fields=await currentCalculation(p),normal=before.items[0];
 await chooseComparison(p,big.id,normal.id);
 assert.deepEqual((await comparisonRows(p)).slice(1),[['Total','400,0 g','400,0 g'],['Componente A','300,0 g','300,0 g'],['Componente B','100,0 g','100,0 g']]);
 assert.deepEqual(await savedItems(p),before);assert.deepEqual(await currentCalculation(p),fields);
 await p.driver.navigate().refresh();assert.deepEqual(await savedItems(p),before);await p.click('[data-sim-restore="'+big.id+'"]');
 assert.deepEqual(await componentAmounts(p),['300,0 g (75.0%)','100,0 g (25.0%)']);
 assert.equal(Number(await (await p.element('#comp-ra')).getAttribute('value')),3e307);
 assert.equal(Number(await (await p.element('#comp-rb')).getAttribute('value')),1e307);
});
scenario('intermediario pequeno representavel calcula mas resultado nao representavel continua recusado',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 await inputs(p,{'comp-ra':'1e-200','comp-rb':'1e-200','comp-total':'1e-200'});
 // Valores positivos abaixo da precisão de exibição continuam arredondados pela UI existente.
 assert.deepEqual(await componentAmounts(p),['0,0 g (50.0%)','0,0 g (50.0%)']);await saveNamed(p,'Escala pequena QA');
 const before=await savedItems(p);assert.deepEqual(before.items[0].snapshot,{mode:'comp',a:1e-200,b:1e-200,total:1e-200,unit:'g'});
 await inputs(p,{'comp-ra':1,'comp-rb':1,'comp-total':'5e-324'});await p.waitText('#comp-result','Preencha a proporção');
 await clickSave(p);await p.waitText('#sim-feedback','Preencha valores válidos');assert.deepEqual(await savedItems(p),before);
 await p.fill('#comp-total',300);assert.deepEqual(await componentAmounts(p),['150,0 g (50.0%)','150,0 g (50.0%)']);
 assert.deepEqual(await savedItems(p),before);
});

async function clearDensity(p){
 // clear() isolado não emite input; Backspace percorre o handler real.
 await p.fill('#uso-density','1');await (await p.element('#uso-density')).sendKeys(Key.BACK_SPACE);
 assert.equal(await (await p.element('#uso-density')).getAttribute('value'),'');
}
scenario('densidade zero negativa ou vazia nao assume padrao nem salva resultados obsoletos',async p=>{
 await p.open('/calc.html');assert.equal(await (await p.element('#uso-density')).getAttribute('value'),'1.1');
 for(const [shape,values,expected] of shapes){
  await p.click('label[for="calc-shape-'+shape+'"]');await inputs(p,values);await p.fill('#uso-density',1.1);await p.waitText('#uso-result-value',expected);
  await p.fill('#uso-density',0);assert.equal(await result(p),'—');const fields=await currentCalculation(p);
  await clickSave(p);await p.waitText('#sim-feedback','Preencha valores válidos');assert.equal(await savedItems(p),null);assert.deepEqual(await currentCalculation(p),fields);
  await p.fill('#uso-density',1.1);await p.waitText('#uso-result-value',expected);
 }
 for(const invalid of [-1,'']){
  if(invalid==='')await clearDensity(p);else await p.fill('#uso-density',invalid);
  assert.equal(await result(p),'—');await clickSave(p);await p.waitText('#sim-feedback','Preencha valores válidos');assert.equal(await savedItems(p),null);
  await p.fill('#uso-density',1.1);await p.waitText('#uso-result-value','0,288');
 }
});
scenario('densidade invalida preserva simulacao salva e update valido restaura a densidade informada',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Densidade original QA',10);await p.fill('#uso-density',1.2);await clickSave(p);
 const before=await savedItems(p),id=before.items[0].id;await p.fill('#uso-density',-0.5);await p.fill('#sim-name','Rascunho mantido QA');
 const fields=await currentCalculation(p);assert.equal(await result(p),'—');
 await clickSave(p);await p.waitText('#sim-feedback','Preencha valores válidos');await p.click('[data-sim-update="'+id+'"]');await p.waitText('#sim-feedback','Preencha valores válidos antes de atualizar');
 assert.deepEqual(await savedItems(p),before);assert.deepEqual(await currentCalculation(p),fields);assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Rascunho mantido QA');
 await p.fill('#uso-density',1.3);await updateCurrent(p,id);await p.waitText('#sim-feedback','Simulação atualizada');await p.waitText('#uso-result-value','0,130');
 const saved=await savedItems(p);assert.deepEqual(saved.items,[{...before.items[0],snapshot:{...before.items[0].snapshot,density:1.3}}]);
 await p.driver.navigate().refresh();await p.click('[data-sim-restore="'+id+'"]');await p.waitText('#uso-result-value','0,130');
 assert.equal(await (await p.element('#uso-density')).getAttribute('value'),'1.3');assert.deepEqual(await savedItems(p),saved);
});
scenario('densidade vazia do uso nao interfere no calculo e salvamento de componentes',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Uso incompleto QA',10);await clearDensity(p);assert.equal(await result(p),'—');
 await p.click('label[for="calc-mode-comp"]');await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});await saveNamed(p,'Componentes independentes QA');
 assert.deepEqual(await componentAmounts(p),['200,0 g (66.7%)','100,0 g (33.3%)']);const before=await savedItems(p);
 assert.deepEqual(before.items[0].snapshot,{mode:'comp',a:2,b:1,total:300,unit:'g'});
 await p.click('[data-sim-restore="'+before.items[0].id+'"]');await p.click('label[for="calc-mode-uso"]');
 assert.equal(await (await p.element('#uso-density')).getAttribute('value'),'');assert.equal(await result(p),'—');
 await clickSave(p);await p.waitText('#sim-feedback','Preencha valores válidos');assert.deepEqual(await savedItems(p),before);
 await p.fill('#uso-density',1.1);await p.waitText('#uso-result-value','0,110');await saveNamed(p,'Uso corrigido QA');
 const saved=await savedItems(p);assert.equal(saved.items.length,2);assert.equal(saved.items[0].snapshot.density,1.1);assert.deepEqual(saved.items[1],before.items[0]);
});

const displayedMass=async p=>Number((await result(p)).replace(/kg|\s/g,'').replace(/\./g,'').replace(',','.'));
const assertRelative=(actual,expected)=>{assert.ok(Number.isFinite(actual)&&actual>0);assert.ok(Math.abs(actual/expected-1)<1e-12,actual+' próximo de '+expected);};
scenario('seis formatos calculam massa representavel apesar de intermediario grande',async p=>{
 await p.open('/calc.html');
 for(const [shape,values,expected] of [
  ['rc',{'rc-l':1e103,'rc-w':1e103,'rc-h':1e103},1.1e306],
  ['cc',{'cc-d':1e103,'cc-h':1e103},Math.PI/4*1.1e306],
  ['rcoat',{'rcoat-l':1e155,'rcoat-w':1e155,'rcoat-t':0.001},1.1e303],
  ['ccoat',{'ccoat-d':1e155,'ccoat-t':0.001},Math.PI/4*1.1e303],
  ['sph',{'sph-d':1e103},Math.PI/6*1.1e306],
  ['hsph',{'hsph-d':1e103},Math.PI/12*1.1e306]
 ]){
  await p.click('label[for="calc-shape-'+shape+'"]');await inputs(p,values);assertRelative(await displayedMass(p),expected);
 }
});
scenario('massa grande salva compara e restaura entradas sem mudar o outro modo',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');await p.fill('#comp-total',300);
 const amounts=await componentAmounts(p);await p.click('label[for="calc-mode-uso"]');
 await inputs(p,{'rc-l':1e103,'rc-w':1e103,'rc-h':1e103});await saveNamed(p,'Massa grande QA');
 await p.click('label[for="calc-shape-sph"]');await p.fill('#sph-d',1e103);await saveNamed(p,'Esfera grande QA');
 const saved=await savedItems(p),draft=await currentCalculation(p);
 await chooseComparison(p,saved.items[1].id,saved.items[0].id);await p.waitText('#compare-feedback','Comparação pronta');
 assert.deepEqual(await currentCalculation(p),draft);assert.deepEqual(await savedItems(p),saved);
 const quantities=await p.driver.findElements(By.css('#compare-result tbody tr:last-child td'));
 const masses=await Promise.all(quantities.map(async e=>Number((await e.getText()).replace(/kg|\s/g,'').replace(/\./g,'').replace(',','.'))));
 assertRelative(masses[0],1.1e306);assertRelative(masses[1],Math.PI/6*1.1e306);
 await p.click('[data-sim-restore="'+saved.items[1].id+'"]');await p.click('label[for="calc-mode-comp"]');
 assert.equal(await (await p.element('#comp-total')).getAttribute('value'),'300');assert.deepEqual(await componentAmounts(p),amounts);
 await p.click('label[for="calc-mode-uso"]');
 await p.driver.navigate().refresh();await p.element('#sim-list');await p.click('[data-sim-restore="'+saved.items[1].id+'"]');
 assertRelative(await displayedMass(p),1.1e306);assert.equal(Number(await (await p.element('#rc-l')).getAttribute('value')),1e103);
 assert.deepEqual(await savedItems(p),saved);await p.click('label[for="calc-mode-comp"]');
 // Recarga reinicia rascunhos não salvos; restaurar uso não preenche componentes.
 assert.equal(await (await p.element('#comp-total')).getAttribute('value'),'');
 await p.fill('#comp-total',300);assert.deepEqual(await componentAmounts(p),amounts);
});
scenario('produto pequeno recupera massa finita mas resultado nao representavel continua recusado',async p=>{
 await p.open('/calc.html');await inputs(p,{'rc-l':1e-200,'rc-w':1e-200,'rc-h':1e200});
 assert.equal((await result(p)).replace(/\s/g,''),'0,000kg');await saveNamed(p,'Massa pequena QA');const saved=await savedItems(p);
 assert.deepEqual(saved.items[0].snapshot.values,[1e-200,1e-200,1e200]);
 for(const values of [{'rc-l':1e308,'rc-w':1e308,'rc-h':1e308},{'rc-l':1e-200,'rc-w':1e-200,'rc-h':1e-200}]){
  await inputs(p,values);assert.equal(await result(p),'—');await clickSave(p);await p.waitText('#sim-feedback','Preencha valores válidos');assert.deepEqual(await savedItems(p),saved);
 }
 await inputs(p,shapes[0][1]);await p.waitText('#uso-result-value','0,110');assert.deepEqual(await savedItems(p),saved);
});

scenario('comparacao converte g e kg somente por escolha explicita sem alterar simulacoes ou rascunho',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});await p.select('#comp-unit','g');await saveNamed(p,'Gramas QA');
 await inputs(p,{'comp-ra':3,'comp-rb':1,'comp-total':0.6});await p.select('#comp-unit','kg');await saveNamed(p,'Quilos QA');
 await p.fill('#sim-name','Rascunho preservado QA');
 const saved=await savedItems(p),fields=await currentCalculation(p),first=saved.items.find(i=>i.name==='Gramas QA').id,second=saved.items.find(i=>i.name==='Quilos QA').id;
 assert.equal(await (await p.element('#compare-mass-unit')).getAttribute('value'),'');
 await chooseComparison(p,first,second);await p.waitText('#compare-feedback','mesma unidade');assert.equal((await p.driver.findElements(By.css('#compare-result table'))).length,0);
 await p.select('#compare-mass-unit','g');await p.click('#compare-sim');await p.waitText('#compare-feedback','Componentes em g');
 assert.deepEqual(await comparisonRows(p),[['Unidade original','g','kg'],['Proporção A:B','2:1','3:1'],['Total','300,0 g','600,0 g'],['Componente A','200,0 g','450,0 g'],['Componente B','100,0 g','150,0 g']]);
 assert.equal(await p.text('#compare-result caption'),'Comparação de simulações salvas · componentes em g');
 await p.select('#compare-mass-unit','kg');assert.equal((await p.driver.findElements(By.css('#compare-result table'))).length,0);
 await p.click('#compare-sim');await p.waitText('#compare-feedback','Componentes em kg');
 assert.deepEqual(await comparisonRows(p),[['Unidade original','g','kg'],['Proporção A:B','2:1','3:1'],['Total','0,300 kg','0,600 kg'],['Componente A','0,200 kg','0,450 kg'],['Componente B','0,100 kg','0,150 kg']]);
 assert.deepEqual(await savedItems(p),saved);assert.deepEqual(await currentCalculation(p),fields);assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Rascunho preservado QA');
 await p.select('#compare-mass-unit','');await p.click('#compare-sim');await p.waitText('#compare-feedback','mesma unidade');assert.equal((await p.driver.findElements(By.css('#compare-result table'))).length,0);
 assert.deepEqual(await savedItems(p),saved);assert.deepEqual(await currentCalculation(p),fields);
});
scenario('comparacao nunca converte ml em massa e recuperar unidades salvas mantem volume',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});
 await p.select('#comp-unit','g');await saveNamed(p,'Massa QA');await p.select('#comp-unit','ml');await saveNamed(p,'Volume 300 QA');
 await p.fill('#comp-total',600);await saveNamed(p,'Volume 600 QA');
 const saved=await savedItems(p),fields=await currentCalculation(p),id=name=>saved.items.find(i=>i.name===name).id;
 for(const unit of ['g','kg']){
  await p.select('#compare-mass-unit',unit);
  for(const pair of [[id('Massa QA'),id('Volume 300 QA')],[id('Volume 300 QA'),id('Volume 600 QA')]]){
   await chooseComparison(p,...pair);await p.waitText('#compare-feedback','ml não é convertido em massa');
   assert.equal((await p.driver.findElements(By.css('#compare-result table'))).length,0);
  }
 }
 await p.select('#compare-mass-unit','');await chooseComparison(p,id('Volume 300 QA'),id('Volume 600 QA'));await p.waitText('#compare-feedback','Comparação pronta');
 assert.deepEqual(await comparisonRows(p),[['Proporção A:B','2:1','2:1'],['Total','300,0 ml','600,0 ml'],['Componente A','200,0 ml','400,0 ml'],['Componente B','100,0 ml','200,0 ml']]);
 assert.deepEqual(await savedItems(p),saved);assert.deepEqual(await currentCalculation(p),fields);
});
scenario('conversao recusa estouro ou zero numerico sem gravar e permite recuperar outra unidade',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');await inputs(p,{'comp-ra':1,'comp-rb':1,'comp-total':300});
 await p.select('#comp-unit','g');await saveNamed(p,'Referencia QA');await p.select('#comp-unit','kg');await p.fill('#comp-total',1e307);await saveNamed(p,'Grande QA');
 await p.select('#comp-unit','g');await p.fill('#comp-total',1e-323);await saveNamed(p,'Pequena QA');
 const saved=await savedItems(p),fields=await currentCalculation(p),id=name=>saved.items.find(i=>i.name===name).id;
 for(const [unit,name]of [['g','Grande QA'],['kg','Pequena QA']]){
  await p.select('#compare-mass-unit',unit);await chooseComparison(p,id('Referencia QA'),id(name));
  await p.waitText('#compare-feedback','não são representáveis');assert.equal((await p.driver.findElements(By.css('#compare-result table'))).length,0);
  assert.deepEqual(await savedItems(p),saved);assert.deepEqual(await currentCalculation(p),fields);
 }
 await chooseComparison(p,id('Referencia QA'),id('Grande QA'));await p.waitText('#compare-feedback','Comparação pronta');
 const rows=await comparisonRows(p);assert.deepEqual(rows.slice(0,2),[['Unidade original','g','kg'],['Proporção A:B','1:1','1:1']]);
 assert.equal(rows[2][1],'0,300 kg');assert.equal(rows[3][1],'0,150 kg');assert.equal(rows[4][1],'0,150 kg');
 assert.equal(rows.flat().some(s=>/Infinity|NaN/.test(s)),false);
 assert.deepEqual(await savedItems(p),saved);assert.deepEqual(await currentCalculation(p),fields);
});

async function downloadComparison(p,expected){
 const before=new Set(await readdir(p.downloadDir));let file;
 await p.click('#compare-export');await p.waitText('#compare-feedback','Download da comparação solicitado');
 await p.driver.wait(async()=>{
  for(const name of await readdir(p.downloadDir)){
   if(before.has(name)||!name.endsWith('.txt'))continue;
   const path=join(p.downloadDir,name);try{if(await readFile(path,'utf8')===expected){file=path;return true;}}catch{}
  }
  return false;
 },10000,'comparação TXT concluída pelo Chrome');
 assert.equal(await readFile(file,'utf8'),expected);return file;
}
const usoComparisonText=(first,second)=>'Comparação de simulações salvas\n\nPrimeira simulação: '+first+'\nSegunda simulação: '+second+'\n\nFormato:\n  Primeira: Moldagem retangular\n  Segunda: Moldagem retangular\n\nMedidas:\n  Primeira: 10 cm × 10 cm × 1 cm\n  Segunda: 20 cm × 10 cm × 1 cm\n\nDensidade:\n  Primeira: 1,1 g/ml\n  Segunda: 1,1 g/ml\n\nQuantidade:\n  Primeira: 0,110 kg\n  Segunda: 0,220 kg\n';
scenario('baixar comparacao de uso gera TXT literal completo sem mudar registros ou rascunho',async p=>{
 await p.open('/calc.html');assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 const firstName='<b id="qa-txt-name">Mesa & café QA</b>',secondName='Peça maior QA';
 await prepareProject(p,firstName,10);await clickSave(p);await prepareProject(p,secondName,20);await clickSave(p);
 const saved=await savedItems(p),[second,first]=saved.items;await prepareProject(p,'Rascunho TXT QA',30);
 const fields=await currentCalculation(p);await watchRefreshWrites(p);await chooseComparison(p,first.id,second.id);
 assert.equal(await (await p.element('#compare-export')).isEnabled(),true);
 const table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
 await downloadComparison(p,usoComparisonText(firstName,secondName));
 assert.equal(await p.driver.executeScript('return document.getElementById("qa-txt-name")'),null);
 assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("a[download]").length'),0);
 assert.deepEqual(await savedItems(p),saved);await assertRefreshReadOnly(p,fields,'Rascunho TXT QA');
});
scenario('TXT da comparacao preserva unidades originais e conversao escolhida sem exportar tabela antiga',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});await p.select('#comp-unit','g');await saveNamed(p,'Gramas TXT QA');
 await inputs(p,{'comp-ra':3,'comp-rb':1,'comp-total':0.6});await p.select('#comp-unit','kg');await saveNamed(p,'Quilos TXT QA');
 const saved=await savedItems(p),[second,first]=saved.items,fields=await currentCalculation(p);await watchRefreshWrites(p);
 const expectedG='Comparação de simulações salvas · componentes em g\n\nPrimeira simulação: Gramas TXT QA\nSegunda simulação: Quilos TXT QA\n\nUnidade original:\n  Primeira: g\n  Segunda: kg\n\nProporção A:B:\n  Primeira: 2:1\n  Segunda: 3:1\n\nTotal:\n  Primeira: 300,0 g\n  Segunda: 600,0 g\n\nComponente A:\n  Primeira: 200,0 g\n  Segunda: 450,0 g\n\nComponente B:\n  Primeira: 100,0 g\n  Segunda: 150,0 g\n';
 await p.select('#compare-mass-unit','g');await chooseComparison(p,first.id,second.id);await downloadComparison(p,expectedG);
 const files=await readdir(p.downloadDir);await p.select('#compare-mass-unit','kg');
 assert.equal(await (await p.element('#compare-export')).isEnabled(),false);assert.equal((await comparisonRows(p)).length,0);
 assert.deepEqual(await readdir(p.downloadDir),files);
 await p.click('#compare-sim');
 const expectedKg='Comparação de simulações salvas · componentes em kg\n\nPrimeira simulação: Gramas TXT QA\nSegunda simulação: Quilos TXT QA\n\nUnidade original:\n  Primeira: g\n  Segunda: kg\n\nProporção A:B:\n  Primeira: 2:1\n  Segunda: 3:1\n\nTotal:\n  Primeira: 0,300 kg\n  Segunda: 0,600 kg\n\nComponente A:\n  Primeira: 0,200 kg\n  Segunda: 0,450 kg\n\nComponente B:\n  Primeira: 0,100 kg\n  Segunda: 0,150 kg\n';
 await downloadComparison(p,expectedKg);
 await p.select('#compare-second',first.id);await p.click('#compare-sim');await p.waitText('#compare-feedback','duas simulações diferentes');
 assert.equal(await (await p.element('#compare-export')).isEnabled(),false);assert.equal((await comparisonRows(p)).length,0);
 assert.deepEqual(await savedItems(p),saved);await assertRefreshReadOnly(p,fields,'Quilos TXT QA');
});
scenario('falha ao criar TXT conserva comparacao permite retry e atualizar lista invalida exportacao antiga',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Primeira TXT QA',10);await clickSave(p);await prepareProject(p,'Segunda TXT QA',20);await clickSave(p);
 const saved=await savedItems(p),[second,first]=saved.items,fields=await currentCalculation(p);await chooseComparison(p,first.id,second.id);await watchRefreshWrites(p);
 const table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),files=await readdir(p.downloadDir);
 await p.driver.executeScript('window.__qaComparisonURL=URL.createObjectURL;URL.createObjectURL=()=>{throw Error("QA URL");};');
 await p.click('#compare-export');await p.waitText('#compare-feedback','Não foi possível baixar a comparação');
 assert.deepEqual(await readdir(p.downloadDir),files);assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
 assert.equal(await (await p.element('#compare-export')).isEnabled(),true);assert.deepEqual(await savedItems(p),saved);await assertRefreshReadOnly(p,fields,'Segunda TXT QA');
 await p.driver.executeScript('URL.createObjectURL=window.__qaComparisonURL');
 await downloadComparison(p,usoComparisonText(first.name,second.name));
 await p.click('#sim-refresh');await p.waitText('#sim-feedback','Lista atualizada');
 assert.equal(await (await p.element('#compare-export')).isEnabled(),false);assert.equal((await comparisonRows(p)).length,0);
 assert.deepEqual(await savedItems(p),saved);await assertRefreshReadOnly(p,fields,'Segunda TXT QA');
});

scenario('componente menor representavel nao desaparece por subtracao nas tres unidades',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 for(const unit of ['g','ml','kg']){
  const big=unit==='kg'?'10.000.000.000.000.000,000 kg':'10.000.000.000.000.000,0 '+unit;
  const small=unit==='kg'?'1,000 kg':'1,0 '+unit;
  await inputs(p,{'comp-ra':'1e16','comp-rb':1,'comp-total':'1e16'});await p.select('#comp-unit',unit);
  assert.deepEqual(await componentAmounts(p),[big+' (100.0%)',small+' (0.0%)']);
  await inputs(p,{'comp-ra':1,'comp-rb':'1e16','comp-total':'1e16'});
  assert.deepEqual(await componentAmounts(p),[small+' (0.0%)',big+' (100.0%)']);
  assert.equal(await savedItems(p),null);
 }
});
scenario('parcela menor salva compara e restaura sem mudar entradas e resultado nao representavel continua recusado',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 await inputs(p,{'comp-ra':'1e16','comp-rb':1,'comp-total':'1e16'});await saveNamed(p,'B menor QA');
 const first=(await savedItems(p)).items[0];assert.deepEqual(first.snapshot,{mode:'comp',a:1e16,b:1,total:1e16,unit:'g'});
 await inputs(p,{'comp-ra':1,'comp-rb':'1e16','comp-total':'1e16'});await saveNamed(p,'A menor QA');
 const before=await savedItems(p),second=before.items[0],fields=await currentCalculation(p);
 await chooseComparison(p,first.id,second.id);await p.waitText('#compare-feedback','Comparação pronta');
 assert.deepEqual((await comparisonRows(p)).slice(1),[
  ['Total','10.000.000.000.000.000,0 g','10.000.000.000.000.000,0 g'],
  ['Componente A','10.000.000.000.000.000,0 g','1,0 g'],
  ['Componente B','1,0 g','10.000.000.000.000.000,0 g']
 ]);
 assert.deepEqual(await savedItems(p),before);assert.deepEqual(await currentCalculation(p),fields);
 await p.driver.navigate().refresh();await p.element('#sim-list');await p.click('[data-sim-restore="'+first.id+'"]');
 assert.deepEqual(await componentAmounts(p),['10.000.000.000.000.000,0 g (100.0%)','1,0 g (0.0%)']);
 assert.deepEqual(await savedItems(p),before);
 // A razão menor/maior zera antes da multiplicação, mas a parcela final 1e-100 é representável.
 await inputs(p,{'comp-ra':'1e300','comp-rb':'1e-100','comp-total':'1e300'});await saveNamed(p,'B pequeno QA');
 const saved=await savedItems(p),tiny=saved.items[0];
 assert.deepEqual(tiny.snapshot,{mode:'comp',a:1e300,b:1e-100,total:1e300,unit:'g'});
 assert.equal((await componentAmounts(p))[1],'0,0 g (0.0%)','quantidade positiva abaixo da precisão visual mantém o arredondamento');
 for(const previous of before.items)assert.deepEqual(saved.items.find(i=>i.id===previous.id),previous);
 await inputs(p,{'comp-ra':1,'comp-rb':1,'comp-total':'5e-324'});await p.waitText('#comp-result','Preencha a proporção');
 await clickSave(p);await p.waitText('#sim-feedback','Preencha valores válidos');assert.deepEqual(await savedItems(p),saved);
 await p.driver.navigate().refresh();await p.element('#sim-list');await p.click('[data-sim-restore="'+tiny.id+'"]');
 assert.equal((await componentAmounts(p))[1],'0,0 g (0.0%)');assert.deepEqual(await savedItems(p),saved);
 assert.equal(Number(await (await p.element('#comp-rb')).getAttribute('value')),1e-100);
});

const filteredSimulationIds=p=>p.driver.executeScript('return [...document.querySelectorAll("#sim-list [data-sim-restore]")].map(e=>e.getAttribute("data-sim-restore"))');
scenario('busca e modo filtram simulacoes sem alterar calculo comparacao TXT ou armazenamento',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Café Mesa QA',10);await clickSave(p);await prepareProject(p,'Cafe\u0301 Balcao QA',20);await clickSave(p);
 await p.click('label[for="calc-mode-comp"]');await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});await saveNamed(p,'Óleo componentes QA');
 const saved=await savedItems(p),[component,second,first]=saved.items;
 await chooseComparison(p,first.id,second.id);
 await p.click('label[for="calc-mode-uso"]');await prepareProject(p,'Rascunho preservado QA',30);const fields=await currentCalculation(p);
 const table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
 const options=await p.driver.executeScript('return ["compare-first","compare-second"].map(id=>[...document.getElementById(id).options].map(o=>({value:o.value,text:o.textContent})))');
 await watchRefreshWrites(p);
 for(const query of ['  CAFE  ','café','CAFE\u0301']){
  await p.fill('#sim-search',query);assert.deepEqual(await filteredSimulationIds(p),[second.id,first.id]);await p.waitText('#sim-count','2 de 3 simulações');
 }
 await p.select('#sim-mode','uso');assert.deepEqual(await filteredSimulationIds(p),[second.id,first.id]);
 await p.select('#sim-mode','comp');assert.deepEqual(await filteredSimulationIds(p),[]);await p.waitText('#sim-list','Nenhuma simulação corresponde aos filtros.');
 await p.fill('#sim-search','   ');assert.deepEqual(await filteredSimulationIds(p),[component.id]);await p.waitText('#sim-count','1 de 3 simulações');
 await p.fill('#sim-search','<b id="qa-filter-text">');assert.deepEqual(await filteredSimulationIds(p),[]);assert.equal(await p.driver.executeScript('return document.getElementById("qa-filter-text")'),null);
 await p.click('#sim-clear-filters');assert.deepEqual(await filteredSimulationIds(p),saved.items.map(i=>i.id));await p.waitText('#sim-count','3 de 3 simulações');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'sim-search');
 assert.equal(await (await p.element('#sim-search')).getAttribute('value'),'');assert.equal(await (await p.element('#sim-mode')).getAttribute('value'),'');
 assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
 assert.deepEqual(await p.driver.executeScript('return ["compare-first","compare-second"].map(id=>[...document.getElementById(id).options].map(o=>({value:o.value,text:o.textContent})))'),options);
 assert.equal(await (await p.element('#compare-first')).getAttribute('value'),first.id);assert.equal(await (await p.element('#compare-second')).getAttribute('value'),second.id);
 assert.equal(await (await p.element('#compare-export')).isEnabled(),true);
 assert.deepEqual(await savedItems(p),saved);await assertRefreshReadOnly(p,fields,'Rascunho preservado QA');
});
scenario('acoes da lista filtrada usam ID correto e filtro acompanha renomeacao refresh e remocao',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Alvo QA',10);await clickSave(p);await prepareProject(p,'Outro QA',20);await clickSave(p);
 await p.click('label[for="calc-mode-comp"]');await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});await saveNamed(p,'Alvo componentes QA');
 const saved=await savedItems(p),target=saved.items[2];
 await p.fill('#sim-search','alvo');await p.select('#sim-mode','uso');assert.deepEqual(await filteredSimulationIds(p),[target.id]);await watchRefreshWrites(p);
 await p.click('[data-sim-restore="'+target.id+'"]');await p.waitText('#uso-result-value','0,110');
 assert.equal(await (await p.element('#rc-l')).getAttribute('value'),'10');assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Alvo QA');
 const fields=await currentCalculation(p);await assertRefreshReadOnly(p,fields,'Alvo QA');
 await renameTo(p,target.id,'Renomeado QA');assert.deepEqual(await filteredSimulationIds(p),[]);await p.waitText('#sim-count','0 de 3 simulações');
 const renamed=await savedItems(p);assert.deepEqual(renamed.items,saved.items.map(i=>i.id===target.id?{...i,name:'Renomeado QA'}:i));
 assert.deepEqual(await currentCalculation(p),fields);assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Alvo QA');
 await p.click('#sim-refresh');await p.waitText('#sim-feedback','Lista atualizada');assert.deepEqual(await filteredSimulationIds(p),[]);
 assert.equal(await (await p.element('#sim-search')).getAttribute('value'),'alvo');assert.equal(await (await p.element('#sim-mode')).getAttribute('value'),'uso');
 await p.fill('#sim-search','renomeado');assert.deepEqual(await filteredSimulationIds(p),[target.id]);
 await p.click('[data-sim-remove="'+target.id+'"]');const cancel=await p.driver.wait(until.alertIsPresent(),10000);await cancel.dismiss();assert.deepEqual(await savedItems(p),renamed);
 await p.click('[data-sim-remove="'+target.id+'"]');await p.alert(/Remover a simulação/);await waitSaveIdle(p);await p.waitText('#sim-count','0 de 2 simulações');
 const removed=await savedItems(p);assert.deepEqual(removed.items,renamed.items.filter(i=>i.id!==target.id));assert.deepEqual(await currentCalculation(p),fields);
 assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Alvo QA');
 assert.deepEqual((await p.driver.executeScript('return window.__qaRefreshWrites')).map(w=>w.method),['setItem','setItem']);
 await p.click('#sim-clear-filters');assert.deepEqual(await filteredSimulationIds(p),removed.items.map(i=>i.id));
});
scenario('filtros ficam bloqueados durante gravacao sob Web Lock e retornam preservados apos salvar',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Primeira QA',10);await clickSave(p);const first=(await savedItems(p)).items[0];
 await prepareProject(p,'Nova QA',20);await p.fill('#sim-search','primeira');await p.select('#sim-mode','uso');
 const fields=await currentCalculation(p);
 await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaFilterRelease=resolve}))',storageKey);
 await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaFilterRelease==="function"'),10000);
 try{
  await p.click('#save-sim');await p.waitText('#save-sim','Salvando...');
  for(const id of ['sim-search','sim-mode','sim-clear-filters'])assert.equal(await (await p.element('#'+id)).isEnabled(),false);
  const list=await p.driver.executeScript('return document.getElementById("sim-list").innerHTML');
  await p.driver.executeScript('document.getElementById("sim-search").dispatchEvent(new Event("input",{bubbles:true}));document.getElementById("sim-mode").dispatchEvent(new Event("change",{bubbles:true}));');
  assert.equal(await p.driver.executeScript('return document.getElementById("sim-list").innerHTML'),list);
  assert.deepEqual((await savedItems(p)).items,[first]);
  await p.driver.executeScript('window.__qaFilterRelease()');await waitSaveIdle(p);await p.waitText('#sim-feedback','Simulação salva');
  const saved=await savedItems(p);assert.equal(saved.items.length,2);assert.deepEqual(saved.items[1],first);assert.equal(saved.items[0].name,'Nova QA');
  assert.deepEqual(await filteredSimulationIds(p),[first.id]);await p.waitText('#sim-count','1 de 2 simulações');
  assert.equal(await (await p.element('#sim-search')).getAttribute('value'),'primeira');assert.equal(await (await p.element('#sim-mode')).getAttribute('value'),'uso');
  assert.deepEqual(await currentCalculation(p),fields);assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Nova QA');
  for(const id of ['sim-search','sim-mode','sim-clear-filters'])assert.equal(await (await p.element('#'+id)).isEnabled(),true);
  await p.click('#sim-clear-filters');assert.deepEqual(await filteredSimulationIds(p),saved.items.map(i=>i.id));
 }finally{await p.driver.executeScript('if(window.__qaFilterRelease)window.__qaFilterRelease()');}
});

scenario('ordenacao por nome combina filtros sem alterar ordem salva comparacao TXT ou rascunho',async p=>{
 await p.open('/calc.html');
 await prepareProject(p,'Simulação 10 QA',10);await clickSave(p);
 await prepareProject(p,'Simulação 2 QA',20);await clickSave(p);
 await prepareProject(p,'Árvore QA',15);await clickSave(p);
 await p.click('label[for="calc-mode-comp"]');await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});await saveNamed(p,'Componentes QA');
 const saved=await savedItems(p),[component,tree,second,first]=saved.items;
 assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'');
 assert.deepEqual(await filteredSimulationIds(p),saved.items.map(i=>i.id));
 await chooseComparison(p,first.id,second.id);
 await p.click('label[for="calc-mode-uso"]');await prepareProject(p,'Rascunho ordenado QA',30);
 const fields=await currentCalculation(p),table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
 const comparison=await p.driver.executeScript('return ["compare-first","compare-second"].map(id=>({value:document.getElementById(id).value,options:[...document.getElementById(id).options].map(o=>({value:o.value,text:o.textContent}))}))');
 await watchRefreshWrites(p);await p.select('#sim-order','name');
 assert.deepEqual(await filteredSimulationIds(p),[tree.id,component.id,second.id,first.id]);
 await p.fill('#sim-search','simulacao');await p.select('#sim-mode','uso');
 assert.deepEqual(await filteredSimulationIds(p),[second.id,first.id]);await p.waitText('#sim-count','2 de 4 simulações');
 await p.select('#sim-mode','comp');assert.deepEqual(await filteredSimulationIds(p),[]);
 await p.click('#sim-clear-filters');
 assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'name');
 assert.deepEqual(await filteredSimulationIds(p),[tree.id,component.id,second.id,first.id]);
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'sim-search');
 assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
 assert.deepEqual(await p.driver.executeScript('return ["compare-first","compare-second"].map(id=>({value:document.getElementById(id).value,options:[...document.getElementById(id).options].map(o=>({value:o.value,text:o.textContent}))}))'),comparison);
 assert.equal(await (await p.element('#compare-export')).isEnabled(),true);
 await downloadComparison(p,usoComparisonText(first.name,second.name));
 assert.deepEqual(await savedItems(p),saved);await assertRefreshReadOnly(p,fields,'Rascunho ordenado QA');
 await p.select('#sim-order','');assert.deepEqual(await filteredSimulationIds(p),saved.items.map(i=>i.id));
 await p.select('#sim-order','name');await p.driver.navigate().refresh();await p.element('#sim-list');
 assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'');
 assert.deepEqual(await filteredSimulationIds(p),saved.items.map(i=>i.id));assert.deepEqual(await savedItems(p),saved);
});
scenario('renomear restaurar e remover na lista ordenada continuam usando identificador correto',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Zeta QA',10);await clickSave(p);await prepareProject(p,'Alfa QA',20);await clickSave(p);
 const saved=await savedItems(p),[alpha,target]=saved.items;
 await p.select('#sim-order','name');assert.deepEqual(await filteredSimulationIds(p),[alpha.id,target.id]);await watchRefreshWrites(p);
 await p.click('[data-sim-restore="'+target.id+'"]');
 assert.equal(await (await p.element('#rc-l')).getAttribute('value'),'10');
 const fields=await currentCalculation(p);await assertRefreshReadOnly(p,fields,'Zeta QA');
 await renameTo(p,target.id,'Abacate QA');assert.deepEqual(await filteredSimulationIds(p),[target.id,alpha.id]);
 const renamed=await savedItems(p);assert.deepEqual(renamed.items,[alpha,{...target,name:'Abacate QA'}]);
 await p.click('#sim-refresh');await p.waitText('#sim-feedback','Lista atualizada');
 assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'name');
 assert.deepEqual(await filteredSimulationIds(p),[target.id,alpha.id]);
 await p.click('[data-sim-remove="'+target.id+'"]');const cancel=await p.driver.wait(until.alertIsPresent(),10000);await cancel.dismiss();
 assert.deepEqual(await savedItems(p),renamed);
 await p.click('[data-sim-remove="'+target.id+'"]');await p.alert(/Remover a simulação/);await waitSaveIdle(p);
 assert.deepEqual(await filteredSimulationIds(p),[alpha.id]);assert.deepEqual((await savedItems(p)).items,[alpha]);
 assert.deepEqual(await currentCalculation(p),fields);assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Zeta QA');
 assert.deepEqual((await p.driver.executeScript('return window.__qaRefreshWrites')).map(w=>w.method),['setItem','setItem']);
});
scenario('ordenacao fica bloqueada durante Web Lock e reaplica projecao depois de salvar',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Alfa QA',10);await clickSave(p);
 const first=(await savedItems(p)).items[0];
 await prepareProject(p,'Zeta QA',20);await p.select('#sim-order','name');
 await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaOrderRelease=resolve}))',storageKey);
 await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaOrderRelease==="function"'),10000);
 try{
  await p.click('#save-sim');await p.waitText('#save-sim','Salvando...');
  assert.equal(await (await p.element('#sim-order')).isEnabled(),false);
  const list=await p.driver.executeScript('return document.getElementById("sim-list").innerHTML');
  await p.driver.executeScript('document.getElementById("sim-order").dispatchEvent(new Event("change",{bubbles:true}));');
  assert.equal(await p.driver.executeScript('return document.getElementById("sim-list").innerHTML'),list);
  assert.deepEqual((await savedItems(p)).items,[first]);
  await p.driver.executeScript('window.__qaOrderRelease()');await waitSaveIdle(p);await p.waitText('#sim-feedback','Simulação salva');
  const saved=await savedItems(p);assert.equal(saved.items.length,2);assert.deepEqual(saved.items[1],first);assert.equal(saved.items[0].name,'Zeta QA');
  assert.equal(await (await p.element('#sim-order')).isEnabled(),true);
  assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'name');
  assert.deepEqual(await filteredSimulationIds(p),[first.id,saved.items[0].id]);
 }finally{await p.driver.executeScript('if(window.__qaOrderRelease)window.__qaOrderRelease()');}
});

scenario('inverter comparacao de uso troca colunas e TXT sem alterar filtros registros ou rascunho',async p=>{
 await p.open('/calc.html');
 const firstName='<b id="qa-swap-name">Peça 10 QA</b>',secondName='Peça 20 QA';
 await prepareProject(p,firstName,10);await clickSave(p);await prepareProject(p,secondName,20);await clickSave(p);
 const saved=await savedItems(p),[second,first]=saved.items;
 await chooseComparison(p,first.id,second.id);await prepareProject(p,'Rascunho da inversão QA',30);
 await p.fill('#sim-search','peça');await p.select('#sim-mode','uso');await p.select('#sim-order','name');
 const fields=await currentCalculation(p),list=await filteredSimulationIds(p);
 await watchRefreshWrites(p);
 await (await p.element('#compare-swap')).sendKeys(Key.ENTER);
 assert.equal(await (await p.element('#compare-first')).getAttribute('value'),second.id);
 assert.equal(await (await p.element('#compare-second')).getAttribute('value'),first.id);
 assert.deepEqual(await p.driver.executeScript('return [...document.querySelectorAll("#compare-result thead th")].map(e=>e.textContent)'),['Dados',secondName,firstName]);
 assert.deepEqual(await comparisonRows(p),[
  ['Formato','Moldagem retangular','Moldagem retangular'],['Medidas','20 cm × 10 cm × 1 cm','10 cm × 10 cm × 1 cm'],
  ['Densidade','1,1 g/ml','1,1 g/ml'],['Quantidade','0,220 kg','0,110 kg']
 ]);
 const text='Comparação de simulações salvas\n\nPrimeira simulação: '+secondName+'\nSegunda simulação: '+firstName+
  '\n\nFormato:\n  Primeira: Moldagem retangular\n  Segunda: Moldagem retangular\n\nMedidas:\n  Primeira: 20 cm × 10 cm × 1 cm\n  Segunda: 10 cm × 10 cm × 1 cm\n\nDensidade:\n  Primeira: 1,1 g/ml\n  Segunda: 1,1 g/ml\n\nQuantidade:\n  Primeira: 0,220 kg\n  Segunda: 0,110 kg\n';
 await downloadComparison(p,text);
 assert.equal(await p.driver.executeScript('return document.getElementById("qa-swap-name")'),null);
 assert.deepEqual(await filteredSimulationIds(p),list);assert.equal(await (await p.element('#sim-search')).getAttribute('value'),'peça');
 assert.equal(await (await p.element('#sim-mode')).getAttribute('value'),'uso');assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'name');
 await p.click('#compare-swap');await downloadComparison(p,usoComparisonText(firstName,secondName));
 assert.equal(await (await p.element('#compare-first')).getAttribute('value'),first.id);
 assert.equal(await (await p.element('#compare-second')).getAttribute('value'),second.id);
 assert.deepEqual(await savedItems(p),saved);await assertRefreshReadOnly(p,fields,'Rascunho da inversão QA');
});
scenario('inversao conserva unidade comum e recusa pares invalidos sem TXT obsoleto',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 await inputs(p,{'comp-ra':1,'comp-rb':1,'comp-total':200});await p.select('#comp-unit','g');await saveNamed(p,'Gramas QA');
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':0.6});await p.select('#comp-unit','kg');await saveNamed(p,'Quilos QA');
 await inputs(p,{'comp-ra':1,'comp-rb':1,'comp-total':90});await p.select('#comp-unit','ml');await saveNamed(p,'Volume QA');
 const saved=await savedItems(p),[volume,kilos,grams]=saved.items,fields=await currentCalculation(p);await watchRefreshWrites(p);
 await p.select('#compare-mass-unit','g');await chooseComparison(p,grams.id,kilos.id);await p.click('#compare-swap');
 assert.equal(await (await p.element('#compare-mass-unit')).getAttribute('value'),'g');
 assert.deepEqual(await comparisonRows(p),[
  ['Unidade original','kg','g'],['Proporção A:B','2:1','1:1'],['Total','600,0 g','200,0 g'],
  ['Componente A','400,0 g','100,0 g'],['Componente B','200,0 g','100,0 g']
 ]);
 await p.select('#compare-mass-unit','kg');await p.click('#compare-swap');
 assert.deepEqual(await comparisonRows(p),[
  ['Unidade original','g','kg'],['Proporção A:B','1:1','2:1'],['Total','0,200 kg','0,600 kg'],
  ['Componente A','0,100 kg','0,400 kg'],['Componente B','0,100 kg','0,200 kg']
 ]);
 await chooseComparison(p,grams.id,volume.id);await p.click('#compare-swap');await p.waitText('#compare-feedback','ml não é convertido em massa');
 assert.equal(await (await p.element('#compare-first')).getAttribute('value'),volume.id);
 assert.equal(await (await p.element('#compare-second')).getAttribute('value'),grams.id);
 assert.deepEqual(await comparisonRows(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 await p.select('#compare-first',grams.id);await p.select('#compare-second',grams.id);await p.click('#compare-swap');await p.waitText('#compare-feedback','duas simulações diferentes');
 assert.equal(await (await p.element('#compare-first')).getAttribute('value'),grams.id);assert.equal(await (await p.element('#compare-second')).getAttribute('value'),grams.id);
 await p.select('#compare-first','');await p.click('#compare-swap');await p.waitText('#compare-feedback','Escolha duas simulações salvas');
 assert.equal(await (await p.element('#compare-first')).getAttribute('value'),'');assert.equal(await (await p.element('#compare-second')).getAttribute('value'),grams.id);
 assert.deepEqual(await comparisonRows(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 assert.deepEqual(await savedItems(p),saved);await assertRefreshReadOnly(p,fields,'Volume QA');
});
scenario('inversao fica bloqueada durante gravacao e volta a comparar depois do Web Lock',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Primeira QA',10);await clickSave(p);await prepareProject(p,'Segunda QA',20);await clickSave(p);
 const before=await savedItems(p),[second,first]=before.items;await chooseComparison(p,first.id,second.id);
 await prepareProject(p,'Terceira QA',30);
 const fields=await currentCalculation(p),table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
 await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaSwapRelease=resolve}))',storageKey);
 await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaSwapRelease==="function"'),10000);
 try{
  await p.click('#save-sim');await p.waitText('#save-sim','Salvando...');
  assert.equal(await (await p.element('#compare-swap')).isEnabled(),false);
  await p.driver.executeScript('document.getElementById("compare-swap").dispatchEvent(new Event("click",{bubbles:true}));');
  assert.equal(await (await p.element('#compare-first')).getAttribute('value'),first.id);
  assert.equal(await (await p.element('#compare-second')).getAttribute('value'),second.id);
  assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
  assert.deepEqual(await savedItems(p),before);
  await p.driver.executeScript('window.__qaSwapRelease()');await waitSaveIdle(p);await p.waitText('#sim-feedback','Simulação salva');
  assert.equal(await (await p.element('#compare-swap')).isEnabled(),true);
  const saved=await savedItems(p);assert.equal(saved.items.length,3);assert.deepEqual(saved.items.slice(1),before.items);
  await watchRefreshWrites(p);await p.click('#compare-swap');
  assert.equal(await (await p.element('#compare-first')).getAttribute('value'),second.id);
  assert.equal(await (await p.element('#compare-second')).getAttribute('value'),first.id);
  assert.deepEqual((await comparisonRows(p)).at(-1),['Quantidade','0,220 kg','0,110 kg']);
  assert.equal(await (await p.element('#compare-export')).isEnabled(),true);
  assert.deepEqual(await savedItems(p),saved);await assertRefreshReadOnly(p,fields,'Terceira QA');
 }finally{await p.driver.executeScript('if(window.__qaSwapRelease)window.__qaSwapRelease()');}
});

scenario('duplicar usa snapshot salvo e nome literal sem restaurar ou alterar calculo atual e original',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original QA',10);await clickSave(p);
 await prepareProject(p,'Outra QA',20);await clickSave(p);
 const before=await savedItems(p),original=before.items[1];
 await chooseComparison(p,original.id,before.items[0].id);await prepareProject(p,'Rascunho preservado QA',30);
 await p.fill('#sim-search','original');await p.select('#sim-mode','uso');await p.select('#sim-order','name');
 const fields=await currentCalculation(p);await watchRefreshWrites(p);
 await p.click('[data-sim-duplicate="'+original.id+'"]');await p.alert(/Nome da cópia/,'<b id="qa-duplicate">Cópia QA</b> 😊');await waitSaveIdle(p);
 await p.waitText('#sim-feedback','Simulação duplicada');
 const after=await savedItems(p),copy=after.items[0];
 assert.notEqual(copy.id,original.id);assert.equal(new Set(after.items.map(i=>i.id)).size,3);
 assert.deepEqual(copy.snapshot,original.snapshot);assert.equal(copy.name,'<b id="qa-duplicate">Cópia QA</b> 😊');
 assert.deepEqual(after.items.slice(1),before.items);assert.deepEqual(await currentCalculation(p),fields);
 assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Rascunho preservado QA');
 assert.equal(await (await p.element('#sim-search')).getAttribute('value'),'original');
 assert.equal(await (await p.element('#sim-mode')).getAttribute('value'),'uso');assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'name');
 assert.deepEqual(await filteredSimulationIds(p),[original.id]);assert.deepEqual(await comparisonRows(p),[]);
 assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 await p.click('#sim-clear-filters');await p.waitText('#sim-list',copy.name);
 assert.equal(await p.driver.executeScript('return document.getElementById("qa-duplicate")'),null);
 assert.deepEqual(await p.driver.executeScript('return window.__qaRefreshWrites.map(w=>w.method)'),['setItem']);
 await p.driver.navigate().refresh();await p.element('#sim-list');assert.deepEqual(await savedItems(p),after);
});
scenario('duplicacao cancela recusa nome invalido respeita limite e recupera falha de escrita',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':600});await p.select('#comp-unit','g');await saveNamed(p,'Componentes QA');
 const before=await savedItems(p),original=before.items[0],fields=await currentCalculation(p);await watchRefreshWrites(p);
 await p.click('[data-sim-duplicate="'+original.id+'"]');const cancel=await p.driver.wait(until.alertIsPresent(),10000);await cancel.dismiss();
 await p.waitText('#sim-feedback','Duplicação cancelada');
 for(const name of ['   ','X'.repeat(61)]){
  await p.click('[data-sim-duplicate="'+original.id+'"]');await p.alert(/Nome da cópia/,name);await p.waitText('#sim-feedback','Informe um nome');
 }
 assert.deepEqual(await savedItems(p),before);await assertRefreshReadOnly(p,fields,'Componentes QA');
 await p.driver.executeScript(`const target=arguments[0];window.__qaDuplicateSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key===target)throw Error('QA quota');return window.__qaDuplicateSet.call(this,key,value);};`,storageKey);
 // Falha só no Storage desta sessão; restauração permite repetir a mesma ação.
 await p.click('[data-sim-duplicate="'+original.id+'"]');await p.alert(/Nome da cópia/,'Cópia dos componentes QA');await waitSaveIdle(p);
 await p.waitText('#sim-feedback','Não foi possível salvar');assert.deepEqual(await savedItems(p),before);assert.deepEqual(await currentCalculation(p),fields);
 await p.driver.executeScript('Storage.prototype.setItem=window.__qaDuplicateSet');
 await p.click('[data-sim-duplicate="'+original.id+'"]');await p.alert(/Nome da cópia/,'Cópia dos componentes QA');await waitSaveIdle(p);
 const copied=await savedItems(p);assert.equal(copied.items.length,2);assert.deepEqual(copied.items[0].snapshot,original.snapshot);assert.deepEqual(copied.items[1],original);
 const full=Array.from({length:10},(_,i)=>importItem('copy-limit-'+i,'Molde '+i+' QA'));
 await p.driver.executeScript('localStorage.setItem(arguments[0],arguments[1])',storageKey,copyPayload(full));await p.click('#sim-refresh');
 const limit=await savedItems(p);await p.click('[data-sim-duplicate="copy-limit-0"]');await p.waitText('#sim-feedback','Limite de 10 simulações');
 assert.deepEqual(await savedItems(p),limit);assert.deepEqual(await currentCalculation(p),fields);
});
scenario('duplicacao bloqueia outras acoes durante Web Lock e recusa revisao externa sem sobrescrever',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original QA',10);await clickSave(p);
 const before=await savedItems(p),original=before.items[0];await prepareProject(p,'Rascunho QA',30);
 const fields=await currentCalculation(p);
 await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaDuplicateRelease=resolve}))',storageKey);
 await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaDuplicateRelease==="function"'),10000);
 try{
  await p.click('[data-sim-duplicate="'+original.id+'"]');await p.alert(/Nome da cópia/,'Cópia esperando QA');await p.waitText('#save-sim','Salvando...');
  assert.equal(await (await p.element('[data-sim-duplicate="'+original.id+'"]')).isEnabled(),false);
  await p.driver.executeScript('document.querySelector("[data-sim-duplicate]").dispatchEvent(new Event("click",{bubbles:true}));');
  assert.deepEqual(await savedItems(p),before);
  const external={version:1,items:[{...original,name:'Atualizada externamente QA'}]};
  await p.driver.executeScript('localStorage.setItem(arguments[0],arguments[1]);window.__qaDuplicateRelease()',storageKey,JSON.stringify(external));
  await waitSaveIdle(p);await p.waitText('#sim-feedback','A lista foi alterada em outra aba');
  assert.deepEqual(await savedItems(p),external);assert.deepEqual(await currentCalculation(p),fields);
  assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Rascunho QA');
  assert.equal(await (await p.element('[data-sim-duplicate="'+original.id+'"]')).isEnabled(),true);
 }finally{await p.driver.executeScript('if(window.__qaDuplicateRelease)window.__qaDuplicateRelease()');}
});


async function downloadSingleSimulation(p,id){
 const before=new Set(await readdir(p.downloadDir));
 await p.click('[data-sim-export="'+id+'"]');await p.waitText('#sim-feedback','Download da simulação solicitado.');
 const name=await p.driver.wait(async()=>{
  for(const name of await readdir(p.downloadDir)){
   if(before.has(name)||!/^simulacao-resina(?: \(\d+\))?\.json$/.test(name))continue;
   try{JSON.parse(await readFile(join(p.downloadDir,name),'utf8'));return name;}catch{}
  }
  return false;
 },10000,'JSON individual concluído pelo Chrome');
 const file=join(p.downloadDir,name);return {file,data:JSON.parse(await readFile(file,'utf8'))};
}
scenario('JSON individual copia somente snapshot salvo literal sem ler Storage alterar rascunho filtros ou comparacao',async p=>{
 await p.open('/calc.html');await prepareProject(p,'<b id="qa-single-json">Molde QA</b> 😊',10);await clickSave(p);
 await prepareProject(p,'Outro QA',20);await clickSave(p);
 const before=await savedItems(p),[other,original]=before.items;
 await chooseComparison(p,original.id,other.id);await prepareProject(p,'Rascunho JSON QA',30);
 await p.fill('#sim-search','molde');await p.select('#sim-mode','uso');await p.select('#sim-order','name');
 const fields=await currentCalculation(p),list=await filteredSimulationIds(p),table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
 await watchRefreshWrites(p);
 await p.driver.executeScript(`window.__qaSingleGet=Storage.prototype.getItem;window.__qaSingleReads=0;
  Storage.prototype.getItem=function(key){if(this===localStorage){window.__qaSingleReads++;throw new DOMException("QA leitura","SecurityError");}return window.__qaSingleGet.call(this,key);};`);
 let exported;
 try{
  exported=await downloadSingleSimulation(p,original.id);
  assert.deepEqual(exported.data,{version:1,items:[original]});
  assert.equal(await p.driver.executeScript('return window.__qaSingleReads'),0);
 }finally{await p.driver.executeScript('Storage.prototype.getItem=window.__qaSingleGet');}
 assert.deepEqual(await savedItems(p),before);await assertRefreshReadOnly(p,fields,'Rascunho JSON QA');
 assert.deepEqual(await filteredSimulationIds(p),list);
 assert.equal(await (await p.element('#sim-search')).getAttribute('value'),'molde');
 assert.equal(await (await p.element('#sim-mode')).getAttribute('value'),'uso');assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'name');
 assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
 assert.equal(await (await p.element('#compare-export')).isEnabled(),true);
 assert.equal(await p.driver.executeScript('return document.getElementById("qa-single-json")'),null);
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("a[download]").length'),0);
});
scenario('JSON individual preserva g ml e kg e arquivo realmente baixado reimporta apenas a simulacao removida',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 for(const unit of ['g','ml','kg']){
  await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':unit==='kg'?0.6:600});await p.select('#comp-unit',unit);await saveNamed(p,'Componentes '+unit+' QA');
 }
 const before=await savedItems(p),fields=await currentCalculation(p),files=new Map();await watchRefreshWrites(p);
 for(const item of before.items){
  const exported=await downloadSingleSimulation(p,item.id);assert.deepEqual(exported.data,{version:1,items:[item]});files.set(item.snapshot.unit,exported);
 }
 assert.deepEqual(await savedItems(p),before);await assertRefreshReadOnly(p,fields,'Componentes kg QA');
 const grams=before.items.find(i=>i.snapshot.unit==='g'),file=files.get('g').file;
 await p.click('[data-sim-remove="'+grams.id+'"]');await p.alert(/Remover a simulação/);await waitSaveIdle(p);
 const remaining=await savedItems(p);assert.deepEqual(remaining.items,before.items.filter(i=>i.id!==grams.id));
 await (await p.element('#sim-import-file')).sendKeys(file);await importChosen(p,1);
 const imported=await savedItems(p);assert.deepEqual(imported.items,[grams,...remaining.items]);
 assert.deepEqual(await currentCalculation(p),fields);assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Componentes kg QA');
 const writes=await p.driver.executeScript('return window.__qaRefreshWrites.length');assert.equal(writes,2);
 await (await p.element('#sim-import-file')).sendKeys(file);await p.click('#sim-import');await waitSaveIdle(p);await p.waitText('#sim-feedback','Nenhuma simulação nova');
 assert.deepEqual(await savedItems(p),imported);assert.equal(await p.driver.executeScript('return window.__qaRefreshWrites.length'),writes);
 await p.click('[data-sim-restore="'+grams.id+'"]');await p.waitText('#comp-result','400,0 g');await p.waitText('#comp-result','200,0 g');
 await p.driver.navigate().refresh();await p.element('#sim-list');assert.deepEqual(await savedItems(p),imported);
});
scenario('JSON individual recupera falha de URL e bloqueia evento durante gravacao e leitura de importacao',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original JSON QA',10);await clickSave(p);
 const before=await savedItems(p),original=before.items[0];await prepareProject(p,'Rascunho protegido QA',30);
 const fields=await currentCalculation(p),files=await readdir(p.downloadDir);await watchRefreshWrites(p);
 await p.driver.executeScript('window.__qaSingleURL=URL.createObjectURL;URL.createObjectURL=()=>{throw Error("QA URL")};');
 try{
  await p.click('[data-sim-export="'+original.id+'"]');await p.waitText('#sim-feedback','Não foi possível baixar esta simulação.');
  assert.deepEqual(await readdir(p.downloadDir),files);assert.deepEqual(await savedItems(p),before);await assertRefreshReadOnly(p,fields,'Rascunho protegido QA');
 }finally{await p.driver.executeScript('URL.createObjectURL=window.__qaSingleURL');}
 assert.deepEqual((await downloadSingleSimulation(p,original.id)).data,{version:1,items:[original]});
 await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaSingleRelease=resolve}))',storageKey);
 await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaSingleRelease==="function"'),10000);
 const beforeWriteFiles=await readdir(p.downloadDir);
 try{
  await p.click('#save-sim');await p.waitText('#save-sim','Salvando...');
  assert.equal(await (await p.element('[data-sim-export="'+original.id+'"]')).isEnabled(),false);
  await p.driver.executeScript('document.querySelector("[data-sim-export]").dispatchEvent(new Event("click",{bubbles:true}));');
  assert.deepEqual(await readdir(p.downloadDir),beforeWriteFiles);assert.deepEqual(await savedItems(p),before);
  await p.driver.executeScript('window.__qaSingleRelease()');await waitSaveIdle(p);
 }finally{await p.driver.executeScript('if(window.__qaSingleRelease)window.__qaSingleRelease()');}
 const saved=await savedItems(p);assert.equal(saved.items.length,2);assert.deepEqual(saved.items[1],original);
 assert.deepEqual((await downloadSingleSimulation(p,original.id)).data,{version:1,items:[original]});
 // Retém somente a leitura do arquivo local; o texto real é lido ao liberar.
 await chooseCopy(p,copyPayload([importItem('single-import-qa','Importada para bloqueio QA')]));
 await p.driver.executeScript(`window.__qaSingleFileText=File.prototype.text;
  File.prototype.text=function(){const file=this;return new Promise(resolve=>{window.__qaSingleFileRelease=()=>resolve(window.__qaSingleFileText.call(file));});};`);
 await p.click('#sim-import');await p.waitText('#sim-feedback','Lendo cópia local...');
 const beforeReadFiles=await readdir(p.downloadDir);
 try{
  assert.equal(await (await p.element('[data-sim-export="'+original.id+'"]')).isEnabled(),false);
  await p.driver.executeScript('document.querySelector("[data-sim-export]").dispatchEvent(new Event("click",{bubbles:true}));');
  assert.deepEqual(await readdir(p.downloadDir),beforeReadFiles);assert.deepEqual(await savedItems(p),saved);
  await p.driver.executeScript('File.prototype.text=window.__qaSingleFileText;window.__qaSingleFileRelease()');
  const cancel=await p.driver.wait(until.alertIsPresent(),10000);assert.match(await cancel.getText(),/Adicionar 1 simulação/);await cancel.dismiss();
  await waitSaveIdle(p);await p.waitText('#sim-feedback','Importação cancelada.');
 }finally{await p.driver.executeScript('File.prototype.text=window.__qaSingleFileText;if(window.__qaSingleFileRelease)window.__qaSingleFileRelease()');}
 assert.equal(await (await p.element('[data-sim-export="'+original.id+'"]')).isEnabled(),true);
 assert.deepEqual((await downloadSingleSimulation(p,original.id)).data,{version:1,items:[original]});
 assert.deepEqual(await savedItems(p),saved);assert.deepEqual(await currentCalculation(p),fields);
 assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Rascunho protegido QA');
 assert.deepEqual(await p.driver.executeScript('return window.__qaRefreshWrites.map(w=>w.method)'),['setItem']);
});

scenario('compara primeira salva com calculo atual sem gravar ler Storage ou alterar rascunho e exporta TXT identificado',async p=>{
 await p.open('/calc.html');const name='<b id="qa-current-name">Molde & café QA</b>';
 await prepareProject(p,name,10);await clickSave(p);await prepareProject(p,'Outra salva QA',20);await clickSave(p);
 const saved=await savedItems(p),[other,original]=saved.items;
 await chooseComparison(p,original.id,other.id);await prepareProject(p,'Rascunho atual QA',30);
 const fields=await currentCalculation(p);await watchRefreshWrites(p);
 await p.driver.executeScript(`window.__qaCurrentGet=Storage.prototype.getItem;window.__qaCurrentReads=0;
  Storage.prototype.getItem=function(key){if(this===localStorage){window.__qaCurrentReads++;throw new DOMException("QA leitura","SecurityError");}return window.__qaCurrentGet.call(this,key);};`);
 const expected='Comparação de simulação salva com cálculo atual\n\nPrimeira simulação: '+name+'\nSegunda simulação: Cálculo atual (não salvo)\n\nFormato:\n  Primeira: Moldagem retangular\n  Segunda: Moldagem retangular\n\nMedidas:\n  Primeira: 10 cm × 10 cm × 1 cm\n  Segunda: 30 cm × 10 cm × 1 cm\n\nDensidade:\n  Primeira: 1,1 g/ml\n  Segunda: 1,1 g/ml\n\nQuantidade:\n  Primeira: 0,110 kg\n  Segunda: 0,330 kg\n';
 try{
  await (await p.element('#compare-current')).sendKeys(Key.ENTER);await p.waitText('#compare-feedback','Comparação pronta');
  assert.deepEqual(await comparisonRows(p),[
   ['Formato','Moldagem retangular','Moldagem retangular'],['Medidas','10 cm × 10 cm × 1 cm','30 cm × 10 cm × 1 cm'],
   ['Densidade','1,1 g/ml','1,1 g/ml'],['Quantidade','0,110 kg','0,330 kg']
  ]);
  assert.deepEqual(await p.driver.executeScript('return [...document.querySelectorAll("#compare-result thead th")].map(e=>e.textContent)'),['Dados',name,'Cálculo atual (não salvo)']);
  assert.equal(await p.driver.executeScript('return document.getElementById("qa-current-name")'),null);
  assert.equal(await (await p.element('#compare-swap')).isEnabled(),false);
  const table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
  await p.driver.executeScript('document.getElementById("compare-swap").dispatchEvent(new Event("click",{bubbles:true}));');
  await p.fill('#sim-search','molde');await p.select('#sim-mode','uso');await p.select('#sim-order','name');
  assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
  assert.deepEqual(await filteredSimulationIds(p),[original.id]);
  assert.equal(await (await p.element('#compare-first')).getAttribute('value'),original.id);
  assert.equal(await (await p.element('#compare-second')).getAttribute('value'),other.id);
  await downloadComparison(p,expected);assert.equal(await p.driver.executeScript('return window.__qaCurrentReads'),0);
 }finally{await p.driver.executeScript('Storage.prototype.getItem=window.__qaCurrentGet');}
 assert.deepEqual(await savedItems(p),saved);await assertRefreshReadOnly(p,fields,'Rascunho atual QA');
 await p.fill('#rc-l',40);await p.waitText('#compare-feedback','Cálculo atual alterado. Compare novamente.');
 assert.deepEqual(await comparisonRows(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 await p.click('#compare-sim');assert.deepEqual((await comparisonRows(p)).at(-1),['Quantidade','0,110 kg','0,220 kg']);
 assert.equal(await (await p.element('#compare-swap')).isEnabled(),true);
 const normal=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
 await p.fill('#rc-l',50);
 assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),normal,'comparação entre salvas continua independente dos campos');
 assert.deepEqual(await savedItems(p),saved);assert.deepEqual(await p.driver.executeScript('return window.__qaRefreshWrites'),[]);
});

scenario('comparacao com atual usa conversao existente e recusa modo unidade entrada ou selecao invalidos sem tabela obsoleta',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});await p.select('#comp-unit','g');await saveNamed(p,'Gramas salvas QA');
 const saved=await savedItems(p),original=saved.items[0];await p.select('#compare-first',original.id);await p.fill('#sim-name','Rascunho componentes QA');await watchRefreshWrites(p);
 await inputs(p,{'comp-total':0.6});await p.select('#comp-unit','kg');
 await p.click('#compare-current');await p.waitText('#compare-feedback','mesma unidade');assert.deepEqual(await comparisonRows(p),[]);
 await p.select('#compare-mass-unit','g');await p.click('#compare-current');
 assert.deepEqual(await comparisonRows(p),[['Unidade original','g','kg'],['Proporção A:B','2:1','2:1'],['Total','300,0 g','600,0 g'],['Componente A','200,0 g','400,0 g'],['Componente B','100,0 g','200,0 g']]);
 await p.select('#compare-mass-unit','kg');assert.deepEqual(await comparisonRows(p),[]);await p.click('#compare-current');
 assert.deepEqual(await comparisonRows(p),[['Unidade original','g','kg'],['Proporção A:B','2:1','2:1'],['Total','0,300 kg','0,600 kg'],['Componente A','0,200 kg','0,400 kg'],['Componente B','0,100 kg','0,200 kg']]);
 await p.select('#comp-unit','ml');assert.deepEqual(await comparisonRows(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 await p.click('#compare-current');await p.waitText('#compare-feedback','ml não é convertido em massa');assert.deepEqual(await comparisonRows(p),[]);
 await p.select('#comp-unit','kg');await p.fill('#comp-total','');await p.click('#compare-current');
 await p.waitText('#compare-feedback','cálculo atual válido');assert.deepEqual(await comparisonRows(p),[]);
 await p.fill('#comp-total',0.6);await p.click('#compare-current');assert.equal((await comparisonRows(p)).length,5);
 await p.click('label[for="calc-mode-uso"]');assert.deepEqual(await comparisonRows(p),[]);await inputs(p,{'rc-l':10,'rc-w':10,'rc-h':1});
 await p.click('#compare-current');await p.waitText('#compare-feedback','mesmo modo');assert.deepEqual(await comparisonRows(p),[]);
 await p.select('#compare-first','');await p.click('#compare-current');await p.waitText('#compare-feedback','primeira simulação salva');assert.deepEqual(await comparisonRows(p),[]);
 await p.select('#compare-first',original.id);await p.click('label[for="calc-mode-comp"]');await p.click('#compare-current');assert.equal((await comparisonRows(p)).length,5);
 await p.click('[data-sim-restore="'+original.id+'"]');assert.deepEqual(await comparisonRows(p),[]);
 assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 assert.deepEqual(await savedItems(p),saved);assert.deepEqual(await p.driver.executeScript('return window.__qaRefreshWrites'),[]);
});

scenario('comparar atual invalida por formato e bloqueia evento em Web Lock ou importacao sem tocar campos e dados',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Base salva QA',10);await clickSave(p);const before=await savedItems(p),original=before.items[0];
 await p.select('#compare-first',original.id);await prepareProject(p,'Novo rascunho QA',30);await p.click('#compare-current');
 await p.click('label[for="calc-shape-cc"]');assert.deepEqual(await comparisonRows(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 await inputs(p,{'cc-d':10,'cc-h':1});await p.click('#compare-current');assert.equal((await comparisonRows(p)).length,4);
 await p.click('label[for="calc-shape-rc"]');await p.click('#compare-current');
 const fields=await currentCalculation(p),table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
 await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaCurrentRelease=resolve}))',storageKey);
 await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaCurrentRelease==="function"'),10000);
 try{
  await p.click('#save-sim');await p.waitText('#save-sim','Salvando...');
  assert.equal(await (await p.element('#compare-current')).isEnabled(),false);
  await p.driver.executeScript('document.getElementById("compare-current").dispatchEvent(new Event("click",{bubbles:true}));');
  assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
  assert.deepEqual(await savedItems(p),before);assert.deepEqual(await currentCalculation(p),fields);
  await p.driver.executeScript('window.__qaCurrentRelease()');await waitSaveIdle(p);
 }finally{await p.driver.executeScript('if(window.__qaCurrentRelease)window.__qaCurrentRelease()');}
 const saved=await savedItems(p);assert.equal(saved.items.length,2);assert.deepEqual(saved.items[1],original);assert.deepEqual(await currentCalculation(p),fields);
 assert.deepEqual(await comparisonRows(p),[]);await p.click('#compare-current');assert.equal((await comparisonRows(p)).length,4);
 const currentTable=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
 await chooseCopy(p,copyPayload([importItem('current-import-qa','Importada QA')]));
 await p.driver.executeScript(`window.__qaCurrentFileText=File.prototype.text;File.prototype.text=function(){const file=this;return new Promise(resolve=>{window.__qaCurrentFileRelease=()=>resolve(window.__qaCurrentFileText.call(file));});};`);
 await p.click('#sim-import');await p.waitText('#sim-feedback','Lendo cópia local...');
 try{
  assert.equal(await (await p.element('#compare-current')).isEnabled(),false);
  await p.driver.executeScript('document.getElementById("compare-current").dispatchEvent(new Event("click",{bubbles:true}));');
  assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),currentTable);
  assert.deepEqual(await savedItems(p),saved);assert.deepEqual(await currentCalculation(p),fields);
  await p.driver.executeScript('File.prototype.text=window.__qaCurrentFileText;window.__qaCurrentFileRelease()');
  const dialog=await p.driver.wait(until.alertIsPresent(),10000);assert.match(await dialog.getText(),/Adicionar 1 simulação/);await dialog.dismiss();
  await waitSaveIdle(p);await p.waitText('#sim-feedback','Importação cancelada.');
 }finally{await p.driver.executeScript('File.prototype.text=window.__qaCurrentFileText;if(window.__qaCurrentFileRelease)window.__qaCurrentFileRelease()');}
 assert.equal(await (await p.element('#compare-current')).isEnabled(),true);
 assert.equal(await (await p.element('#compare-swap')).isEnabled(),false);
 assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),currentTable);
 assert.deepEqual(await savedItems(p),saved);assert.deepEqual(await currentCalculation(p),fields);
});


const differenceRows13=p=>p.driver.executeScript('return [...document.querySelectorAll("#compare-differences-result [data-difference]")].map(e=>e.textContent)');
scenario('diferencas opcionais de uso mostram sinal inversao e zero com TXT real sem ler ou gravar Storage',async p=>{
 await p.open('/calc.html');const name='<b id="qa-difference-name">Molde A QA</b>';
 await prepareProject(p,name,10);await clickSave(p);await prepareProject(p,'Molde B QA',20);await clickSave(p);
 await prepareProject(p,'Mesma quantidade QA',10);await clickSave(p);
 const saved=await savedItems(p),a=saved.items.find(i=>i.name===name),b=saved.items.find(i=>i.name==='Molde B QA'),equal=saved.items[0];
 await prepareProject(p,'Rascunho independente QA',30);const fields=await currentCalculation(p);await watchRefreshWrites(p);
 assert.equal(await (await p.element('#compare-differences')).isSelected(),false);
 await chooseComparison(p,a.id,b.id);assert.deepEqual(await differenceRows13(p),[]);
 await p.driver.executeScript(`window.__qaDifferenceRead=Storage.prototype.getItem;window.__qaDifferenceReads=0;
  Storage.prototype.getItem=function(key){if(this===localStorage){window.__qaDifferenceReads++;throw new DOMException("QA leitura","SecurityError");}return window.__qaDifferenceRead.call(this,key);};`);
 try{
  await (await p.element('#compare-differences')).sendKeys(' ');await p.waitText('#compare-feedback','Opção de diferenças alterada.');
  assert.deepEqual(await comparisonRows(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
  await p.click('#compare-sim');assert.deepEqual(await differenceRows13(p),['Quantidade: +0,110 kg']);
  assert.deepEqual((await comparisonRows(p)).at(-1),['Quantidade','0,110 kg','0,220 kg']);
  await downloadComparison(p,usoComparisonText(name,'Molde B QA')+'\nDiferenças (segunda − primeira):\nQuantidade: +0,110 kg\n');
  const table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
  await p.fill('#sim-search','Molde A');await p.select('#sim-order','name');assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
  await p.click('#compare-swap');assert.deepEqual(await differenceRows13(p),['Quantidade: -0,110 kg']);
  await p.select('#compare-first',a.id);await p.select('#compare-second',equal.id);await p.click('#compare-sim');
  assert.deepEqual(await differenceRows13(p),['Quantidade: 0,000 kg']);
  await p.click('#compare-differences');assert.deepEqual(await differenceRows13(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
  assert.equal(await p.driver.executeScript('return window.__qaDifferenceReads'),0);
 }finally{await p.driver.executeScript('Storage.prototype.getItem=window.__qaDifferenceRead');}
 assert.deepEqual(await savedItems(p),saved);await assertRefreshReadOnly(p,fields,'Rascunho independente QA');
 assert.equal(await p.driver.executeScript('return document.getElementById("qa-difference-name")'),null);
});
scenario('diferencas de componentes usam unidade validada g kg ou ml sem converter volume em massa',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});await p.select('#comp-unit','g');await saveNamed(p,'Gramas base QA');
 await inputs(p,{'comp-ra':1,'comp-rb':1,'comp-total':0.6});await p.select('#comp-unit','kg');await saveNamed(p,'Quilos segunda QA');
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':100});await p.select('#comp-unit','ml');await saveNamed(p,'Volume QA');
 const saved=await savedItems(p),g=saved.items.find(i=>i.name==='Gramas base QA'),kg=saved.items.find(i=>i.name==='Quilos segunda QA'),ml=saved.items.find(i=>i.name==='Volume QA');
 await p.fill('#sim-name','Rascunho componentes QA');await watchRefreshWrites(p);await p.click('#compare-differences');
 await chooseComparison(p,g.id,kg.id);await p.waitText('#compare-feedback','mesma unidade');assert.deepEqual(await differenceRows13(p),[]);
 await p.select('#compare-mass-unit','g');await p.click('#compare-sim');
 assert.deepEqual(await differenceRows13(p),['Total: +300,0 g','Componente A: +100,0 g','Componente B: +200,0 g']);
 await p.select('#compare-mass-unit','kg');assert.deepEqual(await differenceRows13(p),[]);await p.click('#compare-sim');
 assert.deepEqual(await differenceRows13(p),['Total: +0,300 kg','Componente A: +0,100 kg','Componente B: +0,200 kg']);
 await p.click('#compare-swap');assert.deepEqual(await differenceRows13(p),['Total: -0,300 kg','Componente A: -0,100 kg','Componente B: -0,200 kg']);
 await p.select('#compare-second',ml.id);await p.click('#compare-sim');await p.waitText('#compare-feedback','ml não é convertido em massa');
 assert.deepEqual(await differenceRows13(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 await p.select('#compare-mass-unit','');await p.select('#compare-first',ml.id);
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':200});await p.select('#comp-unit','ml');
 const fields=await currentCalculation(p);await p.click('#compare-current');
 assert.deepEqual(await differenceRows13(p),['Total: +100,0 ml','Componente A: +66,7 ml','Componente B: +33,3 ml']);
 await assertRefreshReadOnly(p,fields,'Rascunho componentes QA');assert.deepEqual(await savedItems(p),saved);
});
scenario('diferencas com calculo atual invalidam na edicao e opcao fica bloqueada durante gravacao',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Base diferenças QA',10);await clickSave(p);
 const before=await savedItems(p),original=before.items[0];await p.select('#compare-first',original.id);await prepareProject(p,'Rascunho diferenças QA',9.99);
 await p.click('#compare-differences');await p.click('#compare-current');assert.deepEqual(await differenceRows13(p),['Quantidade: 0,000 kg'],'diferença negativa menor que a precisão não ganha sinal de zero');
 await p.fill('#rc-l',30);assert.deepEqual(await differenceRows13(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 await p.click('#compare-current');assert.deepEqual(await differenceRows13(p),['Quantidade: +0,220 kg']);
 const table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),fields=await currentCalculation(p);
 await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaDifferenceRelease=resolve}))',storageKey);
 await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaDifferenceRelease==="function"'),10000);
 try{
  await p.click('#save-sim');await p.waitText('#save-sim','Salvando...');
  assert.equal(await (await p.element('#compare-differences')).isEnabled(),false);
  await p.driver.executeScript('document.getElementById("compare-differences").dispatchEvent(new Event("change",{bubbles:true}));');
  assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
  assert.deepEqual(await savedItems(p),before);assert.deepEqual(await currentCalculation(p),fields);
  await p.driver.executeScript('window.__qaDifferenceRelease()');await waitSaveIdle(p);
 }finally{await p.driver.executeScript('if(window.__qaDifferenceRelease)window.__qaDifferenceRelease()');}
 const saved=await savedItems(p);assert.equal(saved.items.length,2);assert.deepEqual(saved.items[1],original);
 assert.deepEqual(await differenceRows13(p),[]);assert.equal(await (await p.element('#compare-differences')).isEnabled(),true);
 assert.equal(await (await p.element('#compare-differences')).isSelected(),true);
 await p.click('#compare-current');assert.deepEqual(await differenceRows13(p),['Quantidade: +0,220 kg']);assert.deepEqual(await currentCalculation(p),fields);
});

const percentageRows14=p=>p.driver.executeScript('return [...document.querySelectorAll("#compare-percentages-result [data-percentage]")].map(e=>e.textContent)');
scenario('percentuais opcionais de uso recalculam base na inversao e exportam TXT sem acessar Storage',async p=>{
 await p.open('/calc.html');const name='<b id="qa-percentage-name">Base QA</b>';
 await prepareProject(p,name,10);await clickSave(p);await prepareProject(p,'Dobro QA',20);await clickSave(p);
 await prepareProject(p,'Igual QA',10);await clickSave(p);
 const saved=await savedItems(p),a=saved.items.find(i=>i.name===name),b=saved.items.find(i=>i.name==='Dobro QA'),equal=saved.items[0];
 await prepareProject(p,'Rascunho percentual QA',30);const fields=await currentCalculation(p);await watchRefreshWrites(p);
 assert.equal(await (await p.element('#compare-percentages')).isSelected(),false);
 await chooseComparison(p,a.id,b.id);assert.deepEqual(await percentageRows14(p),[]);
 await downloadComparison(p,usoComparisonText(name,'Dobro QA'));
 await p.driver.executeScript(`window.__qaPercentRead=Storage.prototype.getItem;window.__qaPercentReads=0;
 Storage.prototype.getItem=function(key){if(this===localStorage){window.__qaPercentReads++;throw new DOMException("QA leitura","SecurityError");}return window.__qaPercentRead.call(this,key);};`);
 try{
  await (await p.element('#compare-percentages')).sendKeys(' ');await p.waitText('#compare-feedback','Opção de variação percentual alterada.');
  assert.deepEqual(await comparisonRows(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
  await p.click('#compare-sim');assert.deepEqual(await percentageRows14(p),['Quantidade: +100,00 %']);
  assert.deepEqual(await differenceRows13(p),[]);
  await downloadComparison(p,usoComparisonText(name,'Dobro QA')+'\nVariação relativa à primeira (%):\nQuantidade: +100,00 %\n');
  const table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
  await p.fill('#sim-search','Base');await p.select('#sim-order','name');assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
  await p.click('#compare-swap');assert.deepEqual(await percentageRows14(p),['Quantidade: -50,00 %']);
  await p.select('#compare-first',a.id);await p.select('#compare-second',equal.id);await p.click('#compare-sim');
  assert.deepEqual(await percentageRows14(p),['Quantidade: 0,00 %']);
  await p.click('#compare-percentages');assert.deepEqual(await percentageRows14(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
  assert.equal(await p.driver.executeScript('return window.__qaPercentReads'),0);
 }finally{await p.driver.executeScript('Storage.prototype.getItem=window.__qaPercentRead');}
 assert.deepEqual(await savedItems(p),saved);await assertRefreshReadOnly(p,fields,'Rascunho percentual QA');
 assert.equal(await p.driver.executeScript('return document.getElementById("qa-percentage-name")'),null);
});
scenario('percentuais de componentes respeitam proporcao unidade validada e recusam converter volume em massa',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});await p.select('#comp-unit','g');await saveNamed(p,'Base g QA');
 await inputs(p,{'comp-ra':1,'comp-rb':1,'comp-total':0.6});await p.select('#comp-unit','kg');await saveNamed(p,'Segunda kg QA');
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':100});await p.select('#comp-unit','ml');await saveNamed(p,'Volume percentual QA');
 const saved=await savedItems(p),g=saved.items.find(i=>i.name==='Base g QA'),kg=saved.items.find(i=>i.name==='Segunda kg QA'),ml=saved.items[0];
 await p.fill('#sim-name','Rascunho percentual componentes QA');await watchRefreshWrites(p);await p.click('#compare-percentages');
 await chooseComparison(p,g.id,kg.id);await p.waitText('#compare-feedback','mesma unidade');assert.deepEqual(await percentageRows14(p),[]);
 for(const unit of ['g','kg']){
  await p.select('#compare-mass-unit',unit);await p.click('#compare-sim');
  assert.deepEqual(await percentageRows14(p),['Total: +100,00 %','Componente A: +50,00 %','Componente B: +200,00 %']);
 }
 await p.click('#compare-swap');assert.deepEqual(await percentageRows14(p),['Total: -50,00 %','Componente A: -33,33 %','Componente B: -66,67 %']);
 await p.select('#compare-second',ml.id);await p.click('#compare-sim');await p.waitText('#compare-feedback','ml não é convertido em massa');
 assert.deepEqual(await percentageRows14(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 await p.select('#compare-mass-unit','');await p.select('#compare-first',ml.id);
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':200});await p.select('#comp-unit','ml');
 const fields=await currentCalculation(p);await p.click('#compare-current');
 assert.deepEqual(await percentageRows14(p),['Total: +100,00 %','Componente A: +100,00 %','Componente B: +100,00 %']);
 await assertRefreshReadOnly(p,fields,'Rascunho percentual componentes QA');assert.deepEqual(await savedItems(p),saved);
});
scenario('percentuais com calculo atual invalidam na edicao e ficam bloqueados durante gravacao',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Base percentual QA',10);await clickSave(p);
 const before=await savedItems(p),original=before.items[0];await p.select('#compare-first',original.id);await prepareProject(p,'Rascunho percentual atual QA',9.9999);
 await p.click('#compare-percentages');await p.click('#compare-current');assert.deepEqual(await percentageRows14(p),['Quantidade: 0,00 %']);
 await p.fill('#rc-l',30);assert.deepEqual(await percentageRows14(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 await p.click('#compare-current');assert.deepEqual(await percentageRows14(p),['Quantidade: +200,00 %']);
 const table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),fields=await currentCalculation(p);
 await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaPercentRelease=resolve}))',storageKey);
 await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaPercentRelease==="function"'),10000);
 try{
  await p.click('#save-sim');await p.waitText('#save-sim','Salvando...');
  assert.equal(await (await p.element('#compare-percentages')).isEnabled(),false);
  await p.driver.executeScript('document.getElementById("compare-percentages").dispatchEvent(new Event("change",{bubbles:true}));');
  assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
  assert.deepEqual(await savedItems(p),before);assert.deepEqual(await currentCalculation(p),fields);
  await p.driver.executeScript('window.__qaPercentRelease()');await waitSaveIdle(p);
 }finally{await p.driver.executeScript('if(window.__qaPercentRelease)window.__qaPercentRelease()');}
 const saved=await savedItems(p);assert.equal(saved.items.length,2);assert.deepEqual(saved.items[1],original);
 assert.deepEqual(await percentageRows14(p),[]);assert.equal(await (await p.element('#compare-percentages')).isEnabled(),true);
 assert.equal(await (await p.element('#compare-percentages')).isSelected(),true);
 await p.click('#compare-current');assert.deepEqual(await percentageRows14(p),['Quantidade: +200,00 %']);assert.deepEqual(await currentCalculation(p),fields);
});


const comparisonSelection15=p=>p.driver.executeScript('return ["compare-first","compare-second"].map(id=>document.getElementById(id).value)');
async function assertComparisonCleared15(p){
 assert.deepEqual(await comparisonSelection15(p),['','']);
 assert.deepEqual(await comparisonRows(p),[]);
 assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'compare-first');
 await p.waitText('#compare-feedback','Comparação limpa.');
}
scenario('limpar comparacao por teclado remove selecoes tabela e TXT sem acessar Storage ou alterar rascunho',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Base limpeza QA',10);await clickSave(p);
 await prepareProject(p,'Segunda limpeza QA',20);await clickSave(p);
 const saved=await savedItems(p),[b,a]=saved.items;
 await prepareProject(p,'Rascunho limpeza QA',30);await p.fill('#sim-search','Base');await p.select('#sim-order','name');
 await chooseComparison(p,a.id,b.id);await downloadComparison(p,usoComparisonText(a.name,b.name));
 const fields=await currentCalculation(p),list=await p.driver.executeScript('return document.getElementById("sim-list").innerHTML');
 await watchRefreshWrites(p);
 await p.driver.executeScript('window.__qaClearRead=Storage.prototype.getItem;window.__qaClearReads=0;Storage.prototype.getItem=function(...args){if(this===localStorage){window.__qaClearReads++;throw new DOMException("QA leitura","SecurityError")}return window.__qaClearRead.apply(this,args)};window.__qaClearURL=URL.createObjectURL;window.__qaClearDownloads=0;URL.createObjectURL=function(...args){window.__qaClearDownloads++;return window.__qaClearURL.apply(this,args)}');
 try{
  await (await p.element('#compare-clear')).sendKeys(Key.ENTER);await assertComparisonCleared15(p);
  assert.equal(await (await p.element('#compare-clear')).getAttribute('aria-controls'),'compare-first compare-second compare-result');
  await p.driver.executeScript('document.getElementById("compare-export").dispatchEvent(new Event("click",{bubbles:true}))');
  assert.equal(await p.driver.executeScript('return window.__qaClearDownloads'),0,'TXT antigo não pode ser exportado');
  assert.equal(await p.driver.executeScript('return window.__qaClearReads'),0);
  assert.equal(await p.driver.executeScript('return document.getElementById("sim-list").innerHTML'),list);
  await p.click('#compare-clear');await assertComparisonCleared15(p);
  await assertRefreshReadOnly(p,fields,'Rascunho limpeza QA');
 }finally{await p.driver.executeScript('Storage.prototype.getItem=window.__qaClearRead;URL.createObjectURL=window.__qaClearURL');}
 assert.deepEqual(await savedItems(p),saved);
 assert.equal(await (await p.element('#sim-search')).getAttribute('value'),'Base');
 assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'name');
 await chooseComparison(p,a.id,b.id);await downloadComparison(p,usoComparisonText(a.name,b.name));await assertRefreshReadOnly(p,fields,'Rascunho limpeza QA');
});
scenario('limpar comparacao atual preserva unidade opcoes campos e permite comparar salvas novamente',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});await p.select('#comp-unit','g');await saveNamed(p,'Base limpeza g QA');
 await inputs(p,{'comp-ra':1,'comp-rb':1,'comp-total':0.6});await p.select('#comp-unit','kg');await saveNamed(p,'Segunda limpeza kg QA');
 const saved=await savedItems(p),[kg,g]=saved.items;
 await p.fill('#sim-name','Rascunho limpeza componentes QA');await p.select('#compare-mass-unit','g');
 await p.click('#compare-differences');await p.click('#compare-percentages');await p.select('#compare-first',g.id);await p.select('#compare-second',kg.id);
 await p.click('#compare-current');assert.equal(await (await p.element('#compare-swap')).isEnabled(),false);
 const fields=await currentCalculation(p);await watchRefreshWrites(p);
 await p.click('#compare-clear');await assertComparisonCleared15(p);
 assert.deepEqual(await differenceRows13(p),[]);assert.deepEqual(await percentageRows14(p),[]);
 assert.equal(await (await p.element('#compare-mass-unit')).getAttribute('value'),'g');
 assert.equal(await (await p.element('#compare-differences')).isSelected(),true);
 assert.equal(await (await p.element('#compare-percentages')).isSelected(),true);
 assert.equal(await (await p.element('#compare-swap')).isEnabled(),true);
 await p.click('#compare-sim');await p.waitText('#compare-feedback','Escolha duas simulações salvas.');
 assert.deepEqual(await comparisonRows(p),[]);assert.equal(await (await p.element('#compare-export')).isEnabled(),false);
 await p.click('#compare-clear');await assertComparisonCleared15(p);
 await chooseComparison(p,g.id,kg.id);
 assert.deepEqual(await differenceRows13(p),['Total: +300,0 g','Componente A: +100,0 g','Componente B: +200,0 g']);
 assert.deepEqual(await percentageRows14(p),['Total: +100,00 %','Componente A: +50,00 %','Componente B: +200,00 %']);
 assert.equal(await (await p.element('#compare-swap')).isEnabled(),true);
 await assertRefreshReadOnly(p,fields,'Rascunho limpeza componentes QA');assert.deepEqual(await savedItems(p),saved);
});
scenario('limpar comparacao fica bloqueado durante Web Lock e leitura de importacao e retoma ao terminar',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Base limpeza pendente QA',10);await clickSave(p);
 const before=await savedItems(p),original=before.items[0];await p.select('#compare-first',original.id);
 await prepareProject(p,'Rascunho limpeza pendente QA',20);await p.click('#compare-current');
 const fields=await currentCalculation(p),selection=await comparisonSelection15(p),table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
 await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaClearRelease=resolve}))',storageKey);
 await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaClearRelease==="function"'),10000);
 try{
  await p.click('#save-sim');await p.waitText('#save-sim','Salvando...');
  assert.equal(await (await p.element('#compare-clear')).isEnabled(),false);
  await p.driver.executeScript('document.getElementById("compare-clear").dispatchEvent(new Event("click",{bubbles:true}))');
  assert.deepEqual(await comparisonSelection15(p),selection);assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
  assert.deepEqual(await savedItems(p),before);assert.deepEqual(await currentCalculation(p),fields);
  await p.driver.executeScript('window.__qaClearRelease()');await waitSaveIdle(p);
 }finally{await p.driver.executeScript('if(window.__qaClearRelease)window.__qaClearRelease()');}
 const saved=await savedItems(p);assert.equal(saved.items.length,2);assert.deepEqual(saved.items[1],original);
 assert.equal(await (await p.element('#compare-clear')).isEnabled(),true);
 await p.click('#compare-current');const currentTable=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
 await chooseCopy(p,copyPayload([importItem('clear-import-qa','Importada limpeza QA')]));
 await p.driver.executeScript('window.__qaClearFileText=File.prototype.text;File.prototype.text=function(){const file=this;return new Promise(resolve=>{window.__qaClearFileRelease=()=>resolve(window.__qaClearFileText.call(file))})}');
 await p.click('#sim-import');await p.waitText('#sim-feedback','Lendo cópia local...');
 try{
  assert.equal(await (await p.element('#compare-clear')).isEnabled(),false);
  await p.driver.executeScript('document.getElementById("compare-clear").dispatchEvent(new Event("click",{bubbles:true}))');
  assert.deepEqual(await comparisonSelection15(p),selection);assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),currentTable);
  assert.deepEqual(await savedItems(p),saved);
  await p.driver.executeScript('File.prototype.text=window.__qaClearFileText;window.__qaClearFileRelease()');
  const dialog=await p.driver.wait(until.alertIsPresent(),10000);assert.match(await dialog.getText(),/Adicionar 1 simulação/);await dialog.dismiss();
  await waitSaveIdle(p);await p.waitText('#sim-feedback','Importação cancelada.');
 }finally{await p.driver.executeScript('File.prototype.text=window.__qaClearFileText;if(window.__qaClearFileRelease)window.__qaClearFileRelease()');}
 assert.equal(await (await p.element('#compare-clear')).isEnabled(),true);
 await watchRefreshWrites(p);await p.click('#compare-clear');await assertComparisonCleared15(p);
 await assertRefreshReadOnly(p,fields,'Rascunho limpeza pendente QA');assert.deepEqual(await savedItems(p),saved);
});


scenario('rotulos das medidas nomeiam e focam campos de todos os formatos sem alterar calculo ou registros',async p=>{
 await p.open('/calc.html');
 const names={'rc-l':'Comprimento (cm)','rc-w':'Largura (cm)','rc-h':'Profundidade (cm)',
  'cc-d':'Diâmetro (cm)','cc-h':'Profundidade (cm)',
  'rcoat-l':'Comprimento (cm)','rcoat-w':'Largura (cm)','rcoat-t':'Espessura (mm)',
  'ccoat-d':'Diâmetro (cm)','ccoat-t':'Espessura (mm)','sph-d':'Diâmetro (cm)','hsph-d':'Diâmetro (cm)'};
 for(const [shape,values,expected] of shapes){
  await p.click('label[for="calc-shape-'+shape+'"]');await inputs(p,values);await p.waitText('#uso-result-value',expected);
  const fields=await currentCalculation(p),output=await result(p);
  for(const id of Object.keys(values)){
   const input=await p.element('#'+id);
   assert.equal((await input.getAccessibleName()).toLocaleLowerCase('pt-BR'),names[id].toLocaleLowerCase('pt-BR'));
   assert.equal(await p.driver.executeScript('const e=document.getElementById(arguments[0]);return e.labels.length===1&&e.labels[0].control===e',id),true);
   await p.click('label[for="'+id+'"]');
   assert.equal(await p.driver.executeScript('return document.activeElement.id'),id);
  }
  assert.deepEqual(await currentCalculation(p),fields);assert.equal(await result(p),output);assert.equal(await savedItems(p),null);
 }
});
scenario('rotulos dos componentes focam controles e preservam presets unidades salvamento e restauracao',async p=>{
 await p.open('/calc.html');await p.click('label[for="calc-mode-comp"]');await p.fill('#comp-total',300);
 const names={'comp-ra':'Componente A','comp-rb':'Componente B','comp-total':'Quantidade total','comp-unit':'Unidade'};
 const initial=await currentCalculation(p);
 for(const [id,name] of Object.entries(names)){
  const element=await p.element('#'+id);
  assert.equal((await element.getAccessibleName()).toLocaleLowerCase('pt-BR'),name.toLocaleLowerCase('pt-BR'));
  assert.equal(await p.driver.executeScript('const e=document.getElementById(arguments[0]);return e.labels.length===1&&e.labels[0].control===e',id),true);
  await p.click('label[for="'+id+'"]');assert.equal(await p.driver.executeScript('return document.activeElement.id'),id);
 }
 assert.deepEqual(await currentCalculation(p),initial);assert.equal(await savedItems(p),null);
 assert.deepEqual(await componentAmounts(p),['200,0 g (66.7%)','100,0 g (33.3%)']);
 await p.click('.preset-btn[data-ra="3"]');await p.fill('#comp-total',400);
 assert.deepEqual(await componentAmounts(p),['300,0 g (75.0%)','100,0 g (25.0%)']);
 await p.select('#comp-unit','kg');await p.fill('#comp-total',4);
 assert.deepEqual(await componentAmounts(p),['3,000 kg (75.0%)','1,000 kg (25.0%)']);
 await saveNamed(p,'Rótulos componentes QA');const saved=await savedItems(p),item=saved.items[0];
 assert.deepEqual(item.snapshot,{mode:'comp',a:3,b:1,total:4,unit:'kg'});
 await p.fill('#comp-total',8);await p.driver.navigate().refresh();await p.click('[data-sim-restore="'+item.id+'"]');
 assert.deepEqual(await componentAmounts(p),['3,000 kg (75.0%)','1,000 kg (25.0%)']);
 assert.deepEqual(await savedItems(p),saved);
 for(const id of Object.keys(names)){
  await p.click('label[for="'+id+'"]');assert.equal(await p.driver.executeScript('return document.activeElement.id'),id);
 }
 assert.deepEqual(await savedItems(p),saved);
});


scenario('JSON da lista visivel respeita busca ordem e preserva os registros salvos',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Alfa Peça QA',10);await clickSave(p);
 await prepareProject(p,'Zeta Peça QA',20);await clickSave(p);
 await prepareProject(p,'Outro QA',30);await clickSave(p);
 const before=await savedItems(p),[other,zeta,alfa]=before.items;
 assert.equal(other.name,'Outro QA');
 await prepareProject(p,'Rascunho QA',40);const fields=await currentCalculation(p);
 await watchRefreshWrites(p);
 await p.fill('#sim-search','peca');await p.select('#sim-mode','uso');await p.select('#sim-order','name');
 assert.deepEqual(await filteredSimulationIds(p),[alfa.id,zeta.id]);
 await p.click('#sim-export-visible');await p.waitText('#sim-feedback','Download das simulações visíveis solicitado.');
 const file=join(p.downloadDir,'simulacoes-visiveis-resina.json');
 const downloaded=await p.driver.wait(async()=>{try{return JSON.parse(await readFile(file,'utf8'));}catch{return false;}},10000,'JSON da lista concluído');
 assert.deepEqual(downloaded,{version:1,items:[alfa,zeta]});
 await p.fill('#sim-search','inexistente');
 await p.click('#sim-export-visible');await p.waitText('#sim-feedback','Nenhuma simulação visível para baixar.');
 assert.deepEqual(await readdir(p.downloadDir),['simulacoes-visiveis-resina.json']);
 assert.deepEqual(await savedItems(p),before);
 await assertRefreshReadOnly(p,fields,'Rascunho QA');
});


scenario('copiar comparacao usa o mesmo texto do TXT e informa falha sem gravar simulacoes',async p=>{
 await p.open('/calc.html');
 assert.equal(await (await p.element('#compare-copy')).isEnabled(),false);
 await prepareProject(p,'Primeira cópia QA',10);await clickSave(p);
 await prepareProject(p,'Segunda cópia QA',20);await clickSave(p);
 const before=await savedItems(p),[second,first]=before.items;
 await prepareProject(p,'Rascunho cópia QA',30);const fields=await currentCalculation(p);
 await watchRefreshWrites(p);
 await p.select('#compare-first',first.id);await p.select('#compare-second',second.id);
 await p.click('#compare-differences');await p.click('#compare-percentages');await p.click('#compare-sim');
 await p.waitText('#compare-feedback','Comparação pronta.');
 assert.equal(await (await p.element('#compare-copy')).isEnabled(),true);
 // Adaptador controlado, sem acessar a área de transferência do ambiente.
 await p.driver.executeScript('window.__qaCopied=[];Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{window.__qaCopied.push(text);if(window.__qaCopyDenied)throw Error("QA negado")}}});');
 await p.click('#compare-copy');await p.waitText('#compare-feedback','Comparação copiada.');
 const [copied]=await p.driver.executeScript('return window.__qaCopied');
 assert.match(copied,/Primeira simulação: Primeira cópia QA/);
 assert.match(copied,/Diferenças \(segunda − primeira\)/);
 assert.match(copied,/Variação relativa à primeira/);
 await p.click('#compare-export');
 const txt=await p.driver.wait(async()=>{try{return await readFile(join(p.downloadDir,'comparacao-resina.txt'),'utf8');}catch{return false;}},10000);
 assert.equal(txt,copied);
 await p.driver.executeScript('window.__qaCopyDenied=true');
 await p.click('#compare-copy');await p.waitText('#compare-feedback','Use Baixar comparação (.txt).');
 await p.waitText('#compare-result','Primeira cópia QA');
 assert.deepEqual(await p.driver.executeScript('return window.__qaCopied'),[copied,copied]);
 await p.click('#compare-clear');
 assert.equal(await (await p.element('#compare-copy')).isEnabled(),false);
 assert.deepEqual(await savedItems(p),before);await assertRefreshReadOnly(p,fields,'Rascunho cópia QA');
});


scenario('formato filtra simulacoes e exportacao visivel sem alterar registros ou comparacao',async p=>{
 await p.open('/calc.html');
 await prepareProject(p,'Molde Retangular QA',10);await clickSave(p);
 await p.click('label[for="calc-shape-cc"]');await inputs(p,{'cc-d':10,'cc-h':1});await p.fill('#sim-name','Molde Circular QA');await clickSave(p);
 await p.click('label[for="calc-mode-comp"]');await p.fill('#comp-total',300);await p.fill('#sim-name','Componentes QA');await clickSave(p);
 const before=await savedItems(p),[comp,circular,retangular]=before.items;
 await p.click('label[for="calc-mode-uso"]');await chooseComparison(p,retangular.id,circular.id);
 const fields=await currentCalculation(p);
 const table=await p.driver.executeScript('return document.getElementById("compare-result").innerHTML');
 await watchRefreshWrites(p);
 await p.select('#sim-shape','calc-shape-cc');assert.deepEqual(await filteredSimulationIds(p),[circular.id]);
 await p.fill('#sim-search','retangular');assert.deepEqual(await filteredSimulationIds(p),[]);
 await p.fill('#sim-search','molde');assert.deepEqual(await filteredSimulationIds(p),[circular.id]);
 await p.click('#sim-export-visible');
 await p.waitText('#sim-feedback','Download das simulações visíveis solicitado.');
 const file=join(p.downloadDir,'simulacoes-visiveis-resina.json');
 const exported=await p.driver.wait(async()=>{try{return JSON.parse(await readFile(file,'utf8'));}catch{return false;}},10000);
 assert.deepEqual(exported,{version:1,items:[circular]});
 await p.fill('#sim-search','');await p.select('#sim-mode','comp');
 assert.equal(await (await p.element('#sim-shape')).isEnabled(),false);
 assert.deepEqual(await filteredSimulationIds(p),[comp.id]);
 await p.select('#sim-mode','uso');
 assert.equal(await (await p.element('#sim-shape')).isEnabled(),true);
 assert.deepEqual(await filteredSimulationIds(p),[circular.id]);
 await p.click('#sim-clear-filters');
 assert.equal(await (await p.element('#sim-shape')).getAttribute('value'),'');
 assert.deepEqual(await filteredSimulationIds(p),[comp.id,circular.id,retangular.id]);
 assert.equal(await p.driver.executeScript('return document.getElementById("compare-result").innerHTML'),table);
 assert.deepEqual(await savedItems(p),before);await assertRefreshReadOnly(p,fields,'Componentes QA');
});


scenario('acoes identificam simulacoes de mesmo nome e preservam o registro acionado pelo teclado',async p=>{
 await p.open('/calc.html');
 await prepareProject(p,'Molde QA',10);await clickSave(p);
 await prepareProject(p,'Outro QA',15);await clickSave(p);
 await prepareProject(p,'Molde QA',20);await clickSave(p);
 const before=await savedItems(p),[second,other,first]=before.items;
 assert.equal(other.name,'Outro QA');
 await prepareProject(p,'Rascunho QA',30);await watchRefreshWrites(p);
 await p.fill('#sim-search','molde');
 assert.deepEqual(await filteredSimulationIds(p),[second.id,first.id]);

 const actions=[['restore','Restaurar'],['update','Atualizar com cálculo atual'],['rename','Renomear'],
  ['duplicate','Duplicar'],['export','Baixar JSON'],['remove','Remover']];
 for(const [id,label] of actions){
  for(const [index,item] of [second,first].entries()){
   const button=await p.element('[data-sim-'+id+'="'+item.id+'"]');
   assert.equal(await button.getText(),label);
   assert.equal(await button.getAccessibleName(),label+': Molde QA (simulação '+(index+1)+' de 2)');
  }
 }
 await (await p.element('[data-sim-restore="'+first.id+'"]')).sendKeys(Key.ENTER);
 await p.waitText('#sim-feedback','Simulação restaurada');
 assert.equal(await (await p.element('#rc-l')).getAttribute('value'),'10');
 assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Molde QA');
 assert.deepEqual(await filteredSimulationIds(p),[second.id,first.id]);
 assert.deepEqual(await savedItems(p),before);
 assert.deepEqual(await p.driver.executeScript('return window.__qaRefreshWrites'),[]);
});


scenario('unidade filtra componentes salvos e JSON sem alterar comparacao ou armazenamento',async p=>{
 await p.open('/calc.html');
 await prepareProject(p,'Molde QA',10);await clickSave(p);
 await p.click('label[for="calc-mode-comp"]');
 await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});
 await p.select('#comp-unit','g');await saveNamed(p,'Massa QA');
 await p.select('#comp-unit','ml');await saveNamed(p,'Volume QA');
 const before=await savedItems(p),[volume,mass,mold]=before.items;
 const fields=await currentCalculation(p);
 const options=()=>p.driver.executeScript('return [...document.querySelectorAll("#compare-first option")].map(o=>o.value)');
 const allOptions=await options();
 await watchRefreshWrites(p);
 const unit=await p.element('#sim-unit');
 assert.equal(await unit.isEnabled(),false);
 await p.select('#sim-mode','comp');assert.equal(await unit.isEnabled(),true);
 await p.select('#sim-unit','ml');assert.deepEqual(await filteredSimulationIds(p),[volume.id]);
 await p.fill('#sim-search','massa');assert.deepEqual(await filteredSimulationIds(p),[]);
 await p.fill('#sim-search','');await p.click('#sim-export-visible');
 const file=join(p.downloadDir,'simulacoes-visiveis-resina.json');
 const exported=await p.driver.wait(async()=>{try{return JSON.parse(await readFile(file,'utf8'));}catch{return false;}},10000);
 assert.deepEqual(exported,{version:1,items:[volume]});
 await p.select('#sim-mode','uso');assert.equal(await unit.isEnabled(),false);
 assert.deepEqual(await filteredSimulationIds(p),[mold.id]);
 await p.select('#sim-mode','comp');assert.deepEqual(await filteredSimulationIds(p),[volume.id]);
 await p.click('#sim-clear-filters');assert.equal(await unit.getAttribute('value'),'');
 assert.equal(await unit.isEnabled(),false);
 assert.deepEqual(await filteredSimulationIds(p),[volume.id,mass.id,mold.id]);
 assert.deepEqual(await options(),allOptions);
 assert.deepEqual(await savedItems(p),before);
 await assertRefreshReadOnly(p,fields,'Volume QA');
});


scenario('comparacao entre salvas aguarda atualizacao pendente no Web Lock',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Primeira QA',10);await clickSave(p);
 await prepareProject(p,'Segunda QA',20);await clickSave(p);
 const before=await savedItems(p),[second,first]=before.items;
 await prepareProject(p,'Rascunho QA',40);
 const fields=await currentCalculation(p);
 await p.select('#compare-first',first.id);await p.select('#compare-second',second.id);
 assert.deepEqual(await comparisonRows(p),[]);
 await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaSavedComparisonRelease=resolve}))',storageKey);
 await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaSavedComparisonRelease==="function"'),10000);
 try{
  await p.click('[data-sim-update="'+first.id+'"]');
  await p.alert(/Atualizar a simulação/);await p.waitText('#save-sim','Salvando...');
  assert.equal(await (await p.element('#compare-sim')).isEnabled(),false);
  await p.driver.executeScript('document.getElementById("compare-sim").dispatchEvent(new Event("click",{bubbles:true}));');
  assert.deepEqual(await comparisonRows(p),[]);
  assert.deepEqual(await savedItems(p),before);
  await p.driver.executeScript('window.__qaSavedComparisonRelease()');
  await waitSaveIdle(p);await p.waitText('#sim-feedback','Simulação atualizada.');
 }finally{await p.driver.executeScript('if(window.__qaSavedComparisonRelease)window.__qaSavedComparisonRelease()');}
 assert.equal(await (await p.element('#compare-sim')).isEnabled(),true);
 assert.deepEqual(await comparisonRows(p),[]);
 await p.click('#compare-sim');await p.waitText('#compare-feedback','Comparação pronta.');
 const after=await savedItems(p);
 assert.equal(after.items[1].snapshot.values[0],40);
 assert.deepEqual(after.items[0],second);
 assert.ok((await comparisonRows(p)).flat().some(value=>value.includes('40')));
 assert.deepEqual(await currentCalculation(p),fields);
});

scenario('restaurar simulacao aguarda gravacao pendente sem trocar campos do calculo',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Salva QA',10);await clickSave(p);
 const before=await savedItems(p),original=before.items[0];
 await prepareProject(p,'Rascunho QA',40);const fields=await currentCalculation(p);
 await p.driver.executeScript('navigator.locks.request(arguments[0],()=>new Promise(resolve=>{window.__qaRestoreRelease=resolve}))',storageKey);
 await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaRestoreRelease==="function"'),10000);
 try{
  await p.click('#save-sim');await p.waitText('#save-sim','Salvando...');
  const selector='[data-sim-restore="'+original.id+'"]';
  assert.equal(await (await p.element(selector)).isEnabled(),false);
  await p.driver.executeScript('document.querySelector(arguments[0]).dispatchEvent(new Event("click",{bubbles:true}));',selector);
  assert.deepEqual(await currentCalculation(p),fields);
  assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Rascunho QA');
  assert.deepEqual(await savedItems(p),before);
  await p.driver.executeScript('window.__qaRestoreRelease()');await waitSaveIdle(p);
 }finally{await p.driver.executeScript('if(window.__qaRestoreRelease)window.__qaRestoreRelease()');}
 const saved=await savedItems(p);assert.equal(saved.items.length,2);
 const button=await p.element('[data-sim-restore="'+original.id+'"]');
 assert.equal(await button.isEnabled(),true);await button.click();
 await p.waitText('#sim-feedback','Simulação restaurada.');
 assert.equal(await (await p.element('#rc-l')).getAttribute('value'),'10');
 assert.deepEqual(await savedItems(p),saved);
});

for(const latestFails of [false,true]){
 scenario('copia antiga nao altera aviso da tentativa mais recente: '+(latestFails?'falha':'sucesso'),async p=>{
  await p.open('/calc.html');await prepareProject(p,'Primeira QA',10);await clickSave(p);
  await prepareProject(p,'Segunda QA',20);await clickSave(p);
  const before=await savedItems(p),[second,first]=before.items;
  await prepareProject(p,'Rascunho QA',40);const fields=await currentCalculation(p);
  await chooseComparison(p,first.id,second.id);const rows=await comparisonRows(p);
  await p.fill('#sim-search','primeira');await watchRefreshWrites(p);
  await p.driver.executeScript('window.__qaComparisonCopies=[];Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:text=>new Promise((resolve,reject)=>window.__qaComparisonCopies.push({text,resolve,reject}))}});');
  await p.click('#compare-copy');await p.click('#compare-copy');
  assert.equal(await p.driver.executeScript('return window.__qaComparisonCopies.length'),2);
  assert.equal(await p.driver.executeScript('return window.__qaComparisonCopies[0].text===window.__qaComparisonCopies[1].text'),true);
  await p.driver.executeScript('const item=window.__qaComparisonCopies[1];if(arguments[0])item.reject(new Error("QA atual"));else item.resolve();',latestFails);
  const expected=latestFails?'Não foi possível copiar a comparação. Use Baixar comparação (.txt).':'Comparação copiada.';
  await p.waitText('#compare-feedback',expected);
  await p.driver.executeAsyncScript('const done=arguments[arguments.length-1],item=window.__qaComparisonCopies[0];if(arguments[0])item.resolve();else item.reject(new Error("QA anterior"));setTimeout(()=>done(true),0);',latestFails);
  assert.equal(await p.text('#compare-feedback'),expected);
  assert.deepEqual(await comparisonRows(p),rows);
  assert.equal(await (await p.element('#sim-search')).getAttribute('value'),'primeira');
  assert.deepEqual(await savedItems(p),before);await assertRefreshReadOnly(p,fields,'Rascunho QA');
 });
}

scenario('copia pendente nao publica aviso depois de recomparar texto identico ou baixar TXT',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Primeira QA',10);await clickSave(p);
 await prepareProject(p,'Segunda QA',20);await clickSave(p);
 const before=await savedItems(p),[second,first]=before.items,fields=await currentCalculation(p);
 await chooseComparison(p,first.id,second.id);const rows=await comparisonRows(p);
 await watchRefreshWrites(p);
 await p.driver.executeScript('window.__qaComparisonCopies=[];Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:text=>new Promise((resolve,reject)=>window.__qaComparisonCopies.push({text,resolve,reject}))}});');
 await p.click('#compare-copy');await p.click('#compare-clear');
 assert.equal(await (await p.element('#compare-copy')).isEnabled(),false);
 await chooseComparison(p,first.id,second.id);
 const ready=await p.text('#compare-feedback');
 await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];window.__qaComparisonCopies[0].resolve();setTimeout(()=>done(true),0)');
 assert.equal(await p.text('#compare-feedback'),ready);
 await p.click('#compare-copy');
 assert.equal(await p.driver.executeScript('return window.__qaComparisonCopies[0].text===window.__qaComparisonCopies[1].text'),true);
 await p.click('#compare-export');await p.waitText('#compare-feedback','Download da comparação solicitado.');
 const downloadNotice=await p.text('#compare-feedback');
 const text=await p.driver.wait(async()=>{try{return await readFile(join(p.downloadDir,'comparacao-resina.txt'),'utf8');}catch{return false;}},10000);
 assert.equal(text,await p.driver.executeScript('return window.__qaComparisonCopies[1].text'));
 await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];window.__qaComparisonCopies[1].reject(new Error("QA apos download"));setTimeout(()=>done(true),0)');
 assert.equal(await p.text('#compare-feedback'),downloadNotice);
 assert.deepEqual(await comparisonRows(p),rows);assert.deepEqual(await savedItems(p),before);
 await assertRefreshReadOnly(p,fields,'Segunda QA');
});

scenario('ordena simulacoes pelo uso em kg combina filtros e exporta sem alterar registros',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Uso leve QA',10);await clickSave(p);
 await prepareProject(p,'Uso pesado QA',30);await clickSave(p);
 await prepareProject(p,'Uso empate <b>QA</b>',10);await clickSave(p);
 await p.click('label[for="calc-shape-sph"]');await inputs(p,{'sph-d':10});await saveNamed(p,'Esfera QA');
 await p.click('label[for="calc-mode-comp"]');await inputs(p,{'comp-ra':2,'comp-rb':1,'comp-total':300});
 await p.select('#comp-unit','g');await saveNamed(p,'Componentes massa QA');
 await p.select('#comp-unit','ml');await saveNamed(p,'Componentes volume QA');
 const before=await savedItems(p),[volume,mass,sphere,tie,heavy,light]=before.items;
 await chooseComparison(p,light.id,heavy.id);const comparison=await comparisonRows(p),fields=await currentCalculation(p);
 await watchRefreshWrites(p);await p.select('#sim-order','mass-asc');
 assert.deepEqual(await filteredSimulationIds(p),[tie.id,light.id,heavy.id,sphere.id,volume.id,mass.id]);
 await p.select('#sim-order','mass-desc');
 assert.deepEqual(await filteredSimulationIds(p),[sphere.id,heavy.id,tie.id,light.id,volume.id,mass.id]);
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("#sim-list strong b").length'),0);
 await p.select('#sim-mode','uso');await p.fill('#sim-search','uso');
 assert.deepEqual(await filteredSimulationIds(p),[heavy.id,tie.id,light.id]);
 await p.fill('#sim-search','');await p.select('#sim-shape','calc-shape-sph');assert.deepEqual(await filteredSimulationIds(p),[sphere.id]);
 await p.select('#sim-mode','comp');assert.deepEqual(await filteredSimulationIds(p),[volume.id,mass.id]);
 await p.select('#sim-unit','ml');assert.deepEqual(await filteredSimulationIds(p),[volume.id]);
 await p.click('#sim-clear-filters');assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'mass-desc');
 const expected=[sphere,heavy,tie,light,volume,mass];assert.deepEqual(await filteredSimulationIds(p),expected.map(i=>i.id));
 await p.click('#sim-export-visible');
 const exported=await p.driver.wait(async()=>{try{return JSON.parse(await readFile(join(p.downloadDir,'simulacoes-visiveis-resina.json'),'utf8'));}catch{return false;}},10000);
 assert.deepEqual(exported,{version:1,items:expected});
 assert.deepEqual(await comparisonRows(p),comparison);assert.deepEqual(await savedItems(p),before);
 await assertRefreshReadOnly(p,fields,'Componentes volume QA');
 await p.driver.navigate().refresh();await p.element('#sim-list');
 assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'');
 assert.deepEqual(await filteredSimulationIds(p),before.items.map(i=>i.id));assert.deepEqual(await savedItems(p),before);
});

scenario('ordem por resina usa entradas salvas e acompanha atualizacao confirmada',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Primeira QA',10);await clickSave(p);
 await prepareProject(p,'Segunda QA',20);await clickSave(p);
 const before=await savedItems(p),[second,first]=before.items;
 await p.select('#sim-order','mass-asc');assert.deepEqual(await filteredSimulationIds(p),[first.id,second.id]);
 await prepareProject(p,'Rascunho QA',5);const fields=await currentCalculation(p);await watchRefreshWrites(p);
 assert.deepEqual(await filteredSimulationIds(p),[first.id,second.id],'editar rascunho nao recalcula registros salvos');
 await p.click('[data-sim-update="'+second.id+'"]');
 const cancel=await p.driver.wait(until.alertIsPresent(),10000);assert.match(await cancel.getText(),/Atualizar a simulação/);await cancel.dismiss();
 assert.deepEqual(await savedItems(p),before);await assertRefreshReadOnly(p,fields,'Rascunho QA');
 await p.click('[data-sim-update="'+second.id+'"]');await p.alert(/Atualizar a simulação/);await waitSaveIdle(p);
 await p.waitText('#sim-feedback','Simulação atualizada.');
 const after=await savedItems(p);assert.deepEqual(after,{version:1,items:[{...second,snapshot:{...second.snapshot,values:[5,10,1]}},first]});
 assert.deepEqual(await filteredSimulationIds(p),[second.id,first.id]);
 assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'mass-asc');
 assert.deepEqual(await currentCalculation(p),fields);assert.equal(await (await p.element('#sim-name')).getAttribute('value'),'Rascunho QA');
 assert.equal(await p.driver.executeScript('return window.__qaRefreshWrites.length'),1);
 await p.driver.navigate().refresh();await p.element('#sim-list');assert.deepEqual(await savedItems(p),after);
});

scenario('nome Z A usa ordem numerica estavel combina filtros e exporta a ordem visivel',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Árvore 2 QA',10);await clickSave(p);
 await prepareProject(p,'Árvore 10 QA',20);await clickSave(p);
 await prepareProject(p,'Árvore 10 QA',30);await clickSave(p);
 await prepareProject(p,'Zebra <b>QA</b>',40);await clickSave(p);
 const before=await savedItems(p),[zebra,tie,ten,two]=before.items;
 await chooseComparison(p,two.id,ten.id);const comparison=await comparisonRows(p),fields=await currentCalculation(p);
 await watchRefreshWrites(p);await p.select('#sim-order','name-desc');
 assert.deepEqual(await filteredSimulationIds(p),[zebra.id,tie.id,ten.id,two.id]);
 await p.select('#sim-order','name');
 assert.deepEqual(await filteredSimulationIds(p),[two.id,tie.id,ten.id,zebra.id]);
 await p.select('#sim-order','name-desc');await p.fill('#sim-search','arvore');
 await p.select('#sim-mode','uso');await p.select('#sim-shape','calc-shape-rc');
 assert.deepEqual(await filteredSimulationIds(p),[tie.id,ten.id,two.id]);
 await p.fill('#sim-search','sem correspondencia QA');assert.deepEqual(await filteredSimulationIds(p),[]);
 await p.click('#sim-clear-filters');
 assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'name-desc');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'sim-search');
 assert.deepEqual(await filteredSimulationIds(p),[zebra.id,tie.id,ten.id,two.id]);
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("#sim-list strong b").length'),0);
 await p.click('#sim-export-visible');
 const exported=await p.driver.wait(async()=>{try{return JSON.parse(await readFile(join(p.downloadDir,'simulacoes-visiveis-resina.json'),'utf8'));}catch{return false;}},10000);
 assert.deepEqual(exported,{version:1,items:[zebra,tie,ten,two]});
 assert.deepEqual(await comparisonRows(p),comparison);assert.deepEqual(await savedItems(p),before);
 await assertRefreshReadOnly(p,fields,'Zebra <b>QA</b>');
 await p.driver.navigate().refresh();await p.element('#sim-list');
 assert.equal(await (await p.element('#sim-order')).getAttribute('value'),'');
 assert.deepEqual(await filteredSimulationIds(p),before.items.map(i=>i.id));assert.deepEqual(await savedItems(p),before);
});

scenario('nome sugerido da copia nao corta emoji no limite e preserva original e calculo',async p=>{
 await p.open('/calc.html');const name='A'.repeat(50)+'😊';
 await prepareProject(p,name,10);await clickSave(p);
 const before=await savedItems(p),original=before.items[0],fields=await currentCalculation(p);
 await p.click('[data-sim-duplicate="'+original.id+'"]');
 await p.alert(/Nome da cópia/);await waitSaveIdle(p);await p.waitText('#sim-feedback','Simulação duplicada.');
 const after=await savedItems(p);
 assert.equal(after.items.length,2);
 assert.equal(after.items[0].name,'Cópia de '+'A'.repeat(50));
 assert.deepEqual(after.items[0].snapshot,original.snapshot);
 assert.deepEqual(after.items[1],original);assert.notEqual(after.items[0].id,original.id);
 assert.deepEqual(await currentCalculation(p),fields);
 await p.driver.navigate().refresh();await p.element('#sim-list');assert.deepEqual(await savedItems(p),after);
});

scenario('nomes apenas invisiveis nao criam renomeiam ou duplicam e nome literal recupera',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original QA',10);await clickSave(p);
 const before=await savedItems(p),original=before.items[0];await watchRefreshWrites(p);
 for(const name of ['\u200B','\uFE0F','\u3164']){
  await p.fill('#sim-name',name);await p.click('#save-sim');
  await p.waitText('#sim-feedback','Informe um nome de 1 a 60');
  assert.deepEqual(await savedItems(p),before);
  await p.click('[data-sim-rename="'+original.id+'"]');await p.alert(/Novo nome/,name);
  await p.waitText('#sim-feedback','Informe um nome de 1 a 60');assert.deepEqual(await savedItems(p),before);
  await p.click('[data-sim-duplicate="'+original.id+'"]');await p.alert(/Nome da cópia/,name);
  await p.waitText('#sim-feedback','Informe um nome de 1 a 60');assert.deepEqual(await savedItems(p),before);
 }
 assert.deepEqual(await p.driver.executeScript('return window.__qaRefreshWrites'),[]);
 const name='Café ☕️ QA\u200B';await p.fill('#sim-name',name);await clickSave(p);
 const after=await savedItems(p);assert.equal(after.items[0].name,name);assert.deepEqual(after.items[1],original);
 assert.deepEqual(after.items[0].snapshot,original.snapshot);
 assert.equal(await p.driver.executeScript('return window.__qaRefreshWrites.length'),1);
 await p.driver.navigate().refresh();await p.element('#sim-list');assert.deepEqual(await savedItems(p),after);
});

for(const state of ['valida','invalida'])scenario('falha ao iniciar copia local '+state+' remove link e permite novo download sem alterar dados',async p=>{
 await p.open('/calc.html');
 if(state==='valida'){
  await prepareProject(p,'Primeira QA',10);await clickSave(p);
  await prepareProject(p,'Segunda QA',20);await clickSave(p);
  const [second,first]=(await savedItems(p)).items;await chooseComparison(p,first.id,second.id);
  await p.fill('#sim-search','primeira');await p.select('#sim-order','name-desc');
 }else{
  await p.driver.executeScript('localStorage.setItem(arguments[0],arguments[1]);localStorage.setItem("qa-other","Preservar QA")',storageKey,'{copia invalida QA\\n');
  await p.driver.navigate().refresh();await p.waitText('#sim-feedback','Os dados armazenados não foram alterados');
 }
 await prepareProject(p,'Rascunho QA',30);
 const fields=await currentCalculation(p),rows=await comparisonRows(p);
 const allStorage=()=>p.driver.executeScript('return {...localStorage}');
 const controls=()=>p.driver.executeScript('return Object.fromEntries(["sim-search","sim-mode","sim-shape","sim-unit","sim-order","compare-first","compare-second"].map(id=>[id,document.getElementById(id).value]).concat([["resetHidden",document.getElementById("sim-reset").hidden]]))');
 const before=await allStorage(),beforeControls=await controls(),raw=before[storageKey];await watchRefreshWrites(p);
 await p.driver.executeScript(`
  window.__qaCopyAnchorClick=HTMLAnchorElement.prototype.click;
  window.__qaCopyRevoke=URL.revokeObjectURL;window.__qaCopyRevoked=[];
  URL.revokeObjectURL=function(url){window.__qaCopyRevoked.push(url);return window.__qaCopyRevoke.call(this,url);};
  HTMLAnchorElement.prototype.click=function(){if(this.download==="simulacoes-resina.json")throw Error("QA inicio de download bloqueado");return window.__qaCopyAnchorClick.call(this);};
 `);
 try{
  for(let attempt=0;attempt<2;attempt++){
   await p.click('#sim-export');await p.waitText('#sim-feedback','Não foi possível baixar a cópia neste navegador.');
   assert.equal(await p.driver.executeScript('return document.querySelectorAll("a[download]").length'),0);
   assert.equal(await p.driver.executeScript('return window.__qaCopyRevoked.length'),attempt+1);
   assert.deepEqual(await allStorage(),before);assert.deepEqual(await controls(),beforeControls);
   assert.deepEqual(await comparisonRows(p),rows);await assertRefreshReadOnly(p,fields,'Rascunho QA');
  }
 }finally{
  await p.driver.executeScript('HTMLAnchorElement.prototype.click=window.__qaCopyAnchorClick;URL.revokeObjectURL=window.__qaCopyRevoke;');
 }
 const file=await downloadCopy(p,raw);assert.equal(await readFile(file,'utf8'),raw);
   assert.equal(await p.driver.executeScript('return document.querySelectorAll("a[download]").length'),0);
 assert.deepEqual(await allStorage(),before);assert.deepEqual(await controls(),beforeControls);
 assert.deepEqual(await comparisonRows(p),rows);await assertRefreshReadOnly(p,fields,'Rascunho QA');
});

scenario('nomes UTF16 incompletos nao criam renomeiam ou duplicam simulacoes',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original Unicode QA',10);await clickSave(p);
 const before=await savedItems(p),original=before.items[0],fields=await currentCalculation(p);
 await watchRefreshWrites(p);
 await p.driver.executeScript('window.__qaUnicodePrompt=window.prompt;');
 try{
  for(const unit of [0xD800,0xDC00]){
   await p.driver.executeScript('window.__qaInvalidName="QA"+String.fromCharCode(arguments[0]);document.getElementById("sim-name").value=window.__qaInvalidName;',unit);
   await p.click('#save-sim');await p.waitText('#sim-feedback','Informe um nome de 1 a 60');
   assert.deepEqual(await savedItems(p),before);
   // Retorno malformado controlado: WebDriver nao transporta surrogates isolados.
   await p.driver.executeScript('window.prompt=()=>window.__qaInvalidName;');
   for(const action of ['rename','duplicate']){
    await p.click('[data-sim-'+action+'="'+original.id+'"]');
    await p.waitText('#sim-feedback','Informe um nome de 1 a 60');
    assert.deepEqual(await savedItems(p),before);
   }
  }
  assert.deepEqual(await p.driver.executeScript('return window.__qaRefreshWrites'),[]);
  assert.deepEqual(await currentCalculation(p),fields);
 }finally{await p.driver.executeScript('window.prompt=window.__qaUnicodePrompt;');}
 const name='Café � Unicode QA';await p.fill('#sim-name',name);await clickSave(p);
 const after=await savedItems(p);assert.equal(after.items[0].name,name);
 assert.deepEqual(after.items[0].snapshot,original.snapshot);assert.deepEqual(after.items[1],original);
 assert.equal(await p.driver.executeScript('return window.__qaRefreshWrites.length'),1);
 await p.driver.navigate().refresh();await p.element('#sim-list');assert.deepEqual(await savedItems(p),after);
});

scenario('criacao resolve IDs repetidos sem invalidar lista e duplicacao compartilha protecao',async p=>{
 await p.open('/calc.html');await watchRefreshWrites(p);
 await p.driver.executeScript('window.__qaCollisionNow=Date.now;window.__qaCollisionRandom=Math.random;Date.now=()=>1700000000000;Math.random=()=>0.25;');
 let after;
 try{
  await prepareProject(p,'Colisao 1 QA',10);await clickSave(p);const first=(await savedItems(p)).items[0];
  await prepareProject(p,'Colisao 2 QA',20);await clickSave(p);const second=(await savedItems(p)).items[0];
  assert.equal(second.id,first.id+'-1');
  await prepareProject(p,'Colisao 3 QA',30);await clickSave(p);
  const before=await savedItems(p),third=before.items[0],fields=await currentCalculation(p);
  assert.equal(third.id,first.id+'-2');assert.deepEqual(before.items.slice(1),[second,first]);
  await p.click('[data-sim-duplicate="'+third.id+'"]');await p.alert(/Nome da cópia/);await waitSaveIdle(p);
  after=await savedItems(p);
  assert.equal(after.items[0].id,first.id+'-3');assert.deepEqual(after.items[0].snapshot,third.snapshot);
  assert.deepEqual(after.items.slice(1),before.items);
  assert.equal(new Set(after.items.map(i=>i.id)).size,4);
  assert.deepEqual(await currentCalculation(p),fields);
  assert.equal(await p.driver.executeScript('return window.__qaRefreshWrites.length'),4);
 }finally{await p.driver.executeScript('Date.now=window.__qaCollisionNow;Math.random=window.__qaCollisionRandom;');}
 await p.driver.navigate().refresh();await p.element('#sim-list');
 assert.deepEqual(await savedItems(p),after);
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("#sim-list > li strong").length'),4);
});


async function selectImport01(p,name,items){
 const path=join(p.downloadDir,name);await writeFile(path,copyPayload(items),'utf8');
 await (await p.element('#sim-import-file')).sendKeys(path);
}
async function holdImportReads01(p){
 await p.driver.executeScript('window.__qaImportText01=File.prototype.text;window.__qaImportReads01=[];File.prototype.text=function(){const file=this;return new Promise((resolve,reject)=>window.__qaImportReads01.push({name:file.name,resolve:()=>window.__qaImportText01.call(file).then(resolve,reject),reject:()=>reject(Error("QA leitura rejeitada"))}));};');
}
async function releaseImport01(p,index,reject=false){
 await p.driver.executeAsyncScript('const done=arguments[arguments.length-1],entry=window.__qaImportReads01[arguments[0]];Promise.resolve(arguments[1]?entry.reject():entry.resolve()).then(()=>setTimeout(()=>done(true),0),e=>done(String(e)));',index,reject);
}
for(const failure of [false,true])scenario('cancelar importacao libera controles e ignora leitura antiga '+(failure?'rejeitada':'concluida'),async p=>{
 await p.open('/calc.html');await prepareProject(p,'Salva 1 QA',10);await clickSave(p);
 await prepareProject(p,'Salva 2 QA',20);await clickSave(p);
 const saved=await savedItems(p);await chooseComparison(p,saved.items[1].id,saved.items[0].id);
 await prepareProject(p,'Rascunho cancelar QA',30);
 await watchRefreshWrites(p);const fields=await currentCalculation(p),rows=await comparisonRows(p);
 const selected=await comparisonSelection15(p);
 await selectImport01(p,'cancelar-importacao-qa.json',[importItem('cancelled-import-qa','Não importar QA')]);
 await holdImportReads01(p);
 try{
  await p.click('#sim-import');await p.waitText('#sim-feedback','Lendo cópia local...');
  assert.equal(await (await p.element('#save-sim')).isEnabled(),false);
  assert.equal(await (await p.element('#sim-import-cancel')).isEnabled(),true);
  await (await p.element('#sim-import-cancel')).sendKeys(Key.ENTER);
  await p.waitText('#sim-feedback','Importação cancelada. As simulações salvas e os campos atuais foram mantidos.');
  assert.equal(await p.driver.executeScript('return document.getElementById("sim-import-cancel").hidden'),true);
  assert.equal(await p.driver.executeScript('return document.activeElement.id'),'sim-import-file');
  assert.equal(await (await p.element('#sim-import-file')).getAttribute('value'),'');
  assert.equal(await (await p.element('#save-sim')).isEnabled(),true);
  assert.deepEqual(await savedItems(p),saved);assert.deepEqual(await comparisonRows(p),rows);
  assert.deepEqual(await comparisonSelection15(p),selected);await assertRefreshReadOnly(p,fields,'Rascunho cancelar QA');
  await clickSave(p);await p.waitText('#sim-feedback','Simulação salva neste navegador.');
  const after=await savedItems(p),notice=await p.text('#sim-feedback');
  assert.equal(after.items.length,3);assert.deepEqual(after.items.slice(1),saved.items);
  assert.equal(await p.driver.executeScript('return window.__qaRefreshWrites.length'),1);
  await releaseImport01(p,0,failure);
  assert.equal(await p.text('#sim-feedback'),notice);
  assert.deepEqual(await savedItems(p),after);assert.deepEqual(await currentCalculation(p),fields);
  assert.equal(await p.driver.executeScript('return window.__qaRefreshWrites.length'),1);
 }finally{await p.driver.executeScript('File.prototype.text=window.__qaImportText01;');}
});

scenario('leitura cancelada nao encerra nova importacao e somente copia atual confirma gravacao',async p=>{
 await p.open('/calc.html');await prepareProject(p,'Original QA',10);await clickSave(p);
 await prepareProject(p,'Rascunho nova importacao QA',30);
 const before=await savedItems(p),fields=await currentCalculation(p);
 await watchRefreshWrites(p);await holdImportReads01(p);
 try{
  await selectImport01(p,'importacao-antiga-qa.json',[importItem('old-cancelled-qa','Antiga QA')]);
  await p.click('#sim-import');await p.waitText('#sim-feedback','Lendo cópia local...');
  await p.click('#sim-import-cancel');
  await selectImport01(p,'importacao-atual-qa.json',[importItem('current-import-qa','Atual QA')]);
  await p.click('#sim-import');await p.waitText('#sim-feedback','Lendo cópia local...');
  await releaseImport01(p,0);
  assert.equal(await p.text('#sim-feedback'),'Lendo cópia local...');
  assert.equal(await (await p.element('#save-sim')).isEnabled(),false);
  assert.equal(await (await p.element('#sim-import-file')).isEnabled(),false);
  assert.equal(await (await p.element('#sim-import-cancel')).isEnabled(),true);
  assert.match(await (await p.element('#sim-import-file')).getAttribute('value'),/importacao-atual-qa\.json$/);
  assert.deepEqual(await savedItems(p),before);await assertRefreshReadOnly(p,fields,'Rascunho nova importacao QA');
  // A confirmação nativa fica aberta; liberar não espera nem responde por ela.
  await p.driver.executeScript('window.__qaImportReads01[1].resolve();');
  await p.alert(/Adicionar 1 simulação/);await waitSaveIdle(p);await p.waitText('#sim-feedback','Cópia importada');
  const after=await savedItems(p);
  assert.deepEqual(after.items,[importItem('current-import-qa','Atual QA'),...before.items]);
  assert.equal(await p.driver.executeScript('return window.__qaRefreshWrites.length'),1);
  assert.equal(await p.driver.executeScript('return document.getElementById("sim-import-cancel").hidden'),true);
  assert.deepEqual(await currentCalculation(p),fields);
  await p.driver.navigate().refresh();await p.element('#sim-list');assert.deepEqual(await savedItems(p),after);
 }finally{await p.driver.executeScript('File.prototype.text=window.__qaImportText01;');}
});
