/* ============================================================
   CALCULADORA DE RESINA — lógica
   Uso standalone: já é chamado pelo calc.html
   Uso na Tray: cole este conteúdo dentro de <script>...</script>
   no "Editor HTML (Desenvolvedor) > No final do body"
   ============================================================ */
(function(){
  function $(id){ return document.getElementById(id); }
  function v(id){ var e=$(id); return e ? parseFloat(e.value) : NaN; }
  function fmt(n,d){ return n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}); }

  var shapes={
    'calc-shape-rc':['Moldagem retangular',['rc-l','rc-w','rc-h']],
    'calc-shape-cc':['Moldagem circular',['cc-d','cc-h']],
    'calc-shape-rcoat':['Revestimento retangular',['rcoat-l','rcoat-w','rcoat-t']],
    'calc-shape-ccoat':['Revestimento circular',['ccoat-d','ccoat-t']],
    'calc-shape-sph':['Esfera',['sph-d']],
    'calc-shape-hsph':['Meia esfera',['hsph-d']]
  };
  function positive(n){ return typeof n==='number'&&Number.isFinite(n)&&n>0; }
  function mass(shape,values,density){
    if(!shapes[shape]||!Array.isArray(values)||values.length!==shapes[shape][1].length||!values.every(positive)||!positive(density))return null;
    var a=values[0],b=values[1],c=values[2],vol;
    if(shape==='calc-shape-rc')vol=a*b*c;
    else if(shape==='calc-shape-cc')vol=Math.PI*(a/2)*(a/2)*b;
    else if(shape==='calc-shape-rcoat')vol=a*b*(c/10);
    else if(shape==='calc-shape-ccoat')vol=Math.PI*(a/2)*(a/2)*(b/10);
    else if(shape==='calc-shape-sph')vol=(4/3)*Math.PI*Math.pow(a/2,3);
    else vol=(2/3)*Math.PI*Math.pow(a/2,3);
    var kg=vol*density/1000;
    if(!positive(kg)){
      // Balanceia fatores só quando o produto intermediário estourou/zerou.
      // As constantes já incluem a geometria e a conversão final para kg.
      var factors=shape==='calc-shape-rc'?[a,b,c,density,1/1000]:
        shape==='calc-shape-cc'?[a,a,b,density,Math.PI/4000]:
        shape==='calc-shape-rcoat'?[a,b,c,density,1/10000]:
        shape==='calc-shape-ccoat'?[a,a,b,density,Math.PI/40000]:
        [a,a,a,density,Math.PI/(shape==='calc-shape-sph'?6000:12000)];
      factors.sort(function(x,y){return x-y;});
      var low=0,high=factors.length-1;kg=1;
      while(low<=high)kg*=kg<1?factors[high--]:factors[low++];
    }
    return positive(kg)?kg:null;
  }
  function components(a,b,total){
    if(![a,b,total].every(positive))return null;
    var sum=a+b,amtA=(total*a)/sum,pA=a/sum*100;
    // Reescala apenas se a soma/produto intermediário estourou ou zerou.
    // Mantém o caminho anterior quando ele já produz um valor representável.
    if(!positive(sum)||!positive(amtA)){
      var scale=Math.max(a,b),scaledA=a/scale,scaledB=b/scale;
      var shareA=scaledA/(scaledA+scaledB);
      amtA=total*shareA;pA=shareA*100;
    }
    var amtB=total-amtA;
    if(!positive(amtB)){
      // A subtração pode apagar a parcela menor, mesmo quando ela é representável.
      var scaleB=Math.max(a,b),denominatorB=a/scaleB+b/scaleB;
      amtB=total*((b/scaleB)/denominatorB);
      // Evita zerar a razão antes de aplicar um total grande.
      if(!positive(amtB))amtB=((total/scaleB)*b)/denominatorB;
      if(positive(amtB))amtA=total-amtB;
    }
    return [amtA,amtB].every(positive)?{a:amtA,b:amtB,pA:pA,pB:100-pA}:null;
  }
  function snapshot(mode){
    if(mode==='uso'){
      var sel=document.querySelector('input[name="calc-shape"]:checked'),shape=sel?sel.id:'calc-shape-rc';
      var density=v('uso-density');
      return {mode:mode,shape:shape,values:shapes[shape][1].map(v),density:density};
    }
    return {mode:'comp',a:v('comp-ra'),b:v('comp-rb'),total:v('comp-total'),unit:$('comp-unit').value};
  }
  function validSnapshot(s){
    return !!s&&((s.mode==='uso'&&mass(s.shape,s.values,s.density)!==null)||
      (s.mode==='comp'&&['g','ml','kg'].indexOf(s.unit)!==-1&&components(s.a,s.b,s.total)!==null));
  }
  function calcUso(){
    invalidateCurrentComparison();
    var out=$('uso-result-value');if(!out)return;
    var s=snapshot('uso'),kg=mass(s.shape,s.values,s.density);
    out.innerHTML=kg===null?'—':fmt(kg,3)+'<span class="calc-unit">kg</span>';
  }
  function calcComp(){
    invalidateCurrentComparison();
    var box=$('comp-result');if(!box)return;
    var s=snapshot('comp'),result=components(s.a,s.b,s.total),unit=s.unit,dec=unit==='kg'?3:1;
    if(!result){box.innerHTML='<div class="calc-comp-empty">Preencha a proporção e a quantidade.</div>';return;}
    box.innerHTML=
      '<div class="calc-comp-result"><div class="calc-comp-bar-head"><span class="calc-name">Componente A</span><span class="calc-amt">'+fmt(result.a,dec)+' '+unit+' ('+result.pA.toFixed(1)+'%)</span></div><div class="calc-bar-track"><div class="calc-bar-fill calc-bar-a" style="width:'+result.pA+'%"></div></div></div>'+
      '<div class="calc-comp-result"><div class="calc-comp-bar-head"><span class="calc-name">Componente B</span><span class="calc-amt">'+fmt(result.b,dec)+' '+unit+' ('+result.pB.toFixed(1)+'%)</span></div><div class="calc-bar-track"><div class="calc-bar-fill calc-bar-b" style="width:'+result.pB+'%"></div></div></div>'+
      '<div class="calc-result-item" style="margin-top:10px"><span class="calc-result-label">Total A + B</span><span class="calc-result-value">'+fmt(s.total,dec)+'<span class="calc-unit">'+unit+'</span></span></div>'+
      '<div class="calc-result-item"><span class="calc-result-label">Proporção utilizada</span><span class="calc-result-value">'+s.a+'<span class="calc-unit">:</span>'+s.b+'</span></div>';
  }

  var storageKey='colmeia.resina.simulations.v1',simulations=[],readable=true,knownRaw=null,saving=false,readingImport=false,importSequence=0,recoveryRaw,comparisonText='',comparisonUsesCurrent=false,comparisonCopyRevision=0;
  function feedback(text){if($('sim-feedback'))$('sim-feedback').textContent=text;}
  function measurements(s){
    return s.values.map(function(value,i){return value+' '+((s.shape==='calc-shape-rcoat'&&i===2)||(s.shape==='calc-shape-ccoat'&&i===1)?'mm':'cm');}).join(' × ');
  }
  function summary(s){
    if(s.mode==='uso')return shapes[s.shape][0]+' · '+measurements(s)+' · '+fmt(s.density,2)+' g/ml · '+fmt(mass(s.shape,s.values,s.density),3)+' kg';
    var result=components(s.a,s.b,s.total),dec=s.unit==='kg'?3:1;
    return 'Componentes '+s.a+':'+s.b+' · A: '+fmt(result.a,dec)+' '+s.unit+' · B: '+fmt(result.b,dec)+' '+s.unit;
  }
  function updateComparisonOutput(){
    ['compare-export','compare-copy'].forEach(function(id){
      if($(id))$(id).disabled=saving||!comparisonText;
    });
  }
  function clearComparison(message){
    comparisonCopyRevision++;
    comparisonText='';comparisonUsesCurrent=false;
    if($('compare-swap'))$('compare-swap').disabled=saving;
    updateComparisonOutput();
    if($('compare-result'))$('compare-result').replaceChildren();
    if($('compare-feedback'))$('compare-feedback').textContent=message||'';
  }
  function invalidateCurrentComparison(){
    if(comparisonUsesCurrent)clearComparison('Cálculo atual alterado. Compare novamente.');
  }
  function comparisonOptions(){
    if(!$('compare-first')||!$('compare-second'))return;
    ['compare-first','compare-second'].forEach(function(id){
      var select=$(id),current=select.value;
      select.replaceChildren(new Option('Selecione uma simulação',''));
      simulations.forEach(function(item,index){
        var mode=item.snapshot.mode==='uso'?shapes[item.snapshot.shape][0]:'Componentes '+item.snapshot.unit;
        select.add(new Option(item.name+' · '+mode+' ('+(index+1)+')',item.id));
      });
      if(simulations.some(function(item){return item.id===current;}))select.value=current;
    });
    clearComparison();
  }
  function comparisonValues(s,targetUnit){
    if(s.mode==='uso')return [shapes[s.shape][0],measurements(s),String(s.density).replace('.',',')+' g/ml',fmt(mass(s.shape,s.values,s.density),3)+' kg'];
    var unit=targetUnit||s.unit,total=s.total;
    if(targetUnit&&unit!==s.unit){
      if(s.unit==='kg'&&unit==='g')total*=1000;
      else if(s.unit==='g'&&unit==='kg')total/=1000;
      else return null;
    }
    var result=components(s.a,s.b,total),dec=unit==='kg'?3:1;
    if(!result)return null;
    return [s.a+':'+s.b,fmt(total,dec)+' '+unit,fmt(result.a,dec)+' '+unit,fmt(result.b,dec)+' '+unit];
  }
  function comparisonDifferences(first,second,target){
    function quantities(s){
      if(s.mode==='uso')return [mass(s.shape,s.values,s.density)];
      var total=s.total;
      if(target&&target!==s.unit)total=s.unit==='kg'?total*1000:total/1000;
      var result=components(s.a,s.b,total);
      return [total,result.a,result.b];
    }
    var a=quantities(first),b=quantities(second),unit=first.mode==='uso'?'kg':target||first.unit;
    var dec=unit==='kg'?3:1,labels=first.mode==='uso'?['Quantidade']:['Total','Componente A','Componente B'];
    return labels.map(function(label,index){
      var difference=b[index]-a[index];
      // A mesma precisão da tabela; não mostra sinal em uma diferença arredondada para zero.
      if(Math.abs(difference)<0.5*Math.pow(10,-dec))difference=0;
      return label+': '+(difference>0?'+':'')+fmt(difference,dec)+' '+unit;
    });
  }
  function comparisonPercentages(first,second,target){
    function quantities(s){
      if(s.mode==='uso')return [mass(s.shape,s.values,s.density)];
      var total=s.total;
      if(target&&target!==s.unit)total=s.unit==='kg'?total*1000:total/1000;
      var result=components(s.a,s.b,total);
      return [total,result.a,result.b];
    }
    var a=quantities(first),b=quantities(second),labels=first.mode==='uso'?['Quantidade']:['Total','Componente A','Componente B'];
    return labels.map(function(label,index){
      var change=a[index]>0?(b[index]-a[index])/a[index]*100:NaN;
      if(!Number.isFinite(change))return label+': não representável';
      if(Math.abs(change)<0.005)change=0;
      return label+': '+(change>0?'+':'')+fmt(change,2)+' %';
    });
  }
  function compareSaved(useCurrent){
    if(saving)return;
    clearComparison();
    var first=simulations.find(function(item){return item.id===$('compare-first').value;}),second=simulations.find(function(item){return item.id===$('compare-second').value;});
    if(useCurrent===true){
      if(!first){clearComparison('Escolha a primeira simulação salva para comparar com o cálculo atual.');return;}
      var current=snapshot($('calc-mode-comp').checked?'comp':'uso');
      if(!validSnapshot(current)){clearComparison('Preencha um cálculo atual válido antes de comparar.');return;}
      second={id:null,name:'Cálculo atual (não salvo)',snapshot:current};
    }
    if(!first||!second){clearComparison('Escolha duas simulações salvas.');return;}
    if(first.id===second.id){clearComparison('Escolha duas simulações diferentes.');return;}
    if(first.snapshot.mode!==second.snapshot.mode){clearComparison('Compare simulações do mesmo modo: uso ou componentes.');return;}
    var target=first.snapshot.mode==='comp'&&$('compare-mass-unit')?$('compare-mass-unit').value:'';
    if(target&&(!['g','kg'].includes(first.snapshot.unit)||!['g','kg'].includes(second.snapshot.unit))){
      clearComparison('A conversão é somente entre g e kg. ml não é convertido em massa.');return;
    }
    if(first.snapshot.mode==='comp'&&first.snapshot.unit!==second.snapshot.unit&&!target){clearComparison('Os componentes devem usar a mesma unidade. Nenhuma conversão foi aplicada.');return;}
    var a=comparisonValues(first.snapshot,target),b=comparisonValues(second.snapshot,target);
    if(!a||!b){clearComparison('Os valores convertidos não são representáveis nesta unidade. Escolha outra unidade de comparação.');return;}
    var table=document.createElement('table'),caption=document.createElement('caption'),head=document.createElement('thead'),body=document.createElement('tbody'),header=document.createElement('tr');
    comparisonUsesCurrent=useCurrent===true;
    caption.textContent=(comparisonUsesCurrent?'Comparação de simulação salva com cálculo atual':'Comparação de simulações salvas')+(target?' · componentes em '+target:'');table.appendChild(caption);
    ['Dados',first.name,second.name].forEach(function(text){var th=document.createElement('th');th.scope='col';th.textContent=text;header.appendChild(th);});
    head.appendChild(header);table.appendChild(head);
    var labels=first.snapshot.mode==='uso'?['Formato','Medidas','Densidade','Quantidade']:['Proporção A:B','Total','Componente A','Componente B'];
    if(target){labels.unshift('Unidade original');a.unshift(first.snapshot.unit);b.unshift(second.snapshot.unit);}
    labels.forEach(function(label,index){var row=document.createElement('tr'),th=document.createElement('th');th.scope='row';th.textContent=label;row.appendChild(th);[a[index],b[index]].forEach(function(text){var cell=document.createElement('td');cell.textContent=text;row.appendChild(cell);});body.appendChild(row);});
    table.appendChild(body);$('compare-result').appendChild(table);
    comparisonText=caption.textContent+'\n\nPrimeira simulação: '+first.name+'\nSegunda simulação: '+second.name+'\n\n'+labels.map(function(label,index){return label+':\n  Primeira: '+a[index]+'\n  Segunda: '+b[index];}).join('\n\n')+'\n';
    if($('compare-differences')&&$('compare-differences').checked){
      var differences=comparisonDifferences(first.snapshot,second.snapshot,target);
      var differenceResult=document.createElement('section'),differenceTitle=document.createElement('h4');
      differenceResult.id='compare-differences-result';differenceResult.setAttribute('aria-label','Diferenças da comparação');
      differenceTitle.textContent='Diferenças (segunda − primeira)';differenceResult.appendChild(differenceTitle);
      differences.forEach(function(text){var line=document.createElement('p');line.dataset.difference='true';line.textContent=text;differenceResult.appendChild(line);});
      $('compare-result').appendChild(differenceResult);
      comparisonText+='\nDiferenças (segunda − primeira):\n'+differences.join('\n')+'\n';
    }
    if($('compare-percentages')&&$('compare-percentages').checked){
      var percentages=comparisonPercentages(first.snapshot,second.snapshot,target);
      var percentageResult=document.createElement('section'),percentageTitle=document.createElement('h4');
      percentageResult.id='compare-percentages-result';percentageResult.setAttribute('aria-label','Variação percentual da comparação');
      percentageTitle.textContent='Variação relativa à primeira (%)';percentageResult.appendChild(percentageTitle);
      percentages.forEach(function(text){var line=document.createElement('p');line.dataset.percentage='true';line.textContent=text;percentageResult.appendChild(line);});
      $('compare-result').appendChild(percentageResult);
      comparisonText+='\nVariação relativa à primeira (%):\n'+percentages.join('\n')+'\n';
    }
    updateComparisonOutput();
    if($('compare-swap'))$('compare-swap').disabled=saving||comparisonUsesCurrent;
    $('compare-feedback').textContent=target?'Comparação pronta. Componentes em '+target+'; 1 kg = 1.000 g. Os registros e os campos atuais não foram alterados.':'Comparação pronta. Os registros e os campos atuais não foram alterados.';
  }
  function resetComparison(){
    if(saving)return;
    $('compare-first').value='';$('compare-second').value='';
    clearComparison('Comparação limpa. Escolha as simulações para comparar novamente.');
    $('compare-first').focus();
  }
  function swapComparison(){
    if(saving||comparisonUsesCurrent)return;
    var first=$('compare-first'),second=$('compare-second');
    if(!first.value||!second.value||first.value===second.value){compareSaved();return;}
    var previous=first.value;first.value=second.value;second.value=previous;
    compareSaved();
  }
  async function copyComparison(){
    if(saving||!comparisonText)return;
    var text=comparisonText,revision=++comparisonCopyRevision;
    try{
      await navigator.clipboard.writeText(text);
      if(revision===comparisonCopyRevision&&!saving&&comparisonText===text)$('compare-feedback').textContent='Comparação copiada.';
    }catch(error){
      if(revision===comparisonCopyRevision&&!saving&&comparisonText===text)$('compare-feedback').textContent='Não foi possível copiar a comparação. Use Baixar comparação (.txt).';
    }
  }
  function exportComparison(){
    if(saving||!comparisonText)return;
    comparisonCopyRevision++;
    var url,link;
    try{
      url=URL.createObjectURL(new Blob([comparisonText],{type:'text/plain;charset=utf-8'}));
      link=document.createElement('a');link.href=url;link.download='comparacao-resina.txt';link.hidden=true;
      document.body.appendChild(link);link.click();
      setTimeout(function(){URL.revokeObjectURL(url);},1000);
      $('compare-feedback').textContent='Download da comparação solicitado. Confira o arquivo baixado.';
    }catch(error){
      if(url)URL.revokeObjectURL(url);
      $('compare-feedback').textContent='Não foi possível baixar a comparação. A tabela e os dados foram mantidos. Tente novamente.';
    }finally{if(link)link.remove();}
  }
  function simulationSearch(value){
    return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  }
  function updateSavedModeFilters(){
    var shape=$('sim-shape'),unit=$('sim-unit'),mode=$('sim-mode')?.value;
    if(shape)shape.disabled=saving||mode==='comp';
    if(unit)unit.disabled=saving||mode!=='comp';
  }
  function filterSaved(){
    if(saving)return;
    updateSavedModeFilters();
    renderSaved(true);
  }
  function clearSavedFilters(){
    if(saving)return;
    $('sim-search').value='';$('sim-mode').value='';
    if($('sim-shape'))$('sim-shape').value='';
    if($('sim-unit'))$('sim-unit').value='';
    filterSaved();$('sim-search').focus();
  }
  function visibleSimulations(){
    var query=simulationSearch($('sim-search')?$('sim-search').value:''),mode=$('sim-mode')?$('sim-mode').value:'';
    var shape=mode==='comp'?'':($('sim-shape')?.value||'');
    var unit=mode==='comp'?($('sim-unit')?.value||''):'';
    var visible=simulations.filter(function(item){
      return (!mode||item.snapshot.mode===mode)&&(!shape||item.snapshot.shape===shape)&&(!unit||item.snapshot.unit===unit)&&(!query||simulationSearch(item.name).includes(query));
    });
    var order=$('sim-order')?$('sim-order').value:'';
    if(order==='name'||order==='name-desc')visible.sort(function(a,b){return a.name.localeCompare(b.name,'pt-BR',{sensitivity:'base',numeric:true})*(order==='name-desc'?-1:1);});
    else if(order==='mass-asc'||order==='mass-desc')visible.sort(function(a,b){
      // Somente simulações de uso têm a mesma grandeza calculada em kg.
      if(a.snapshot.mode!==b.snapshot.mode)return a.snapshot.mode==='uso'?-1:1;
      if(a.snapshot.mode!=='uso')return 0;
      var first=a.snapshot,second=b.snapshot;
      var difference=mass(first.shape,first.values,first.density)-mass(second.shape,second.values,second.density);
      return order==='mass-asc'?difference:-difference;
    });
    return visible;
  }
  function renderSaved(keepComparison){
    var list=$('sim-list');if(!list)return;if(keepComparison!==true)comparisonOptions();list.replaceChildren();
    var visible=visibleSimulations();
    if($('sim-count'))$('sim-count').textContent=visible.length+' de '+simulations.length+' simulações';
    if(!simulations.length){var empty=document.createElement('li');empty.textContent='Nenhuma simulação salva.';list.appendChild(empty);return;}
    if(!visible.length){var missing=document.createElement('li');missing.textContent='Nenhuma simulação corresponde aos filtros.';list.appendChild(missing);return;}
    visible.forEach(function(item,index){
      var row=document.createElement('li'),name=document.createElement('strong'),detail=document.createElement('p'),actions=document.createElement('div');
      name.textContent=item.name;detail.textContent=summary(item.snapshot);actions.className='sim-actions';
      [['Restaurar','data-sim-restore',function(){restore(item);}],['Atualizar com cálculo atual','data-sim-update',function(){updateSaved(item);}],['Renomear','data-sim-rename',function(){renameSaved(item);}],['Duplicar','data-sim-duplicate',function(){duplicateSaved(item);}],['Baixar JSON','data-sim-export',function(){exportSimulation(item);}],['Remover','data-sim-remove',function(){
        if(saving)return;
        if(confirm('Remover a simulação "'+item.name+'"?'))persist(simulations.filter(function(other){return other.id!==item.id;}),'Simulação removida.');
      }]].forEach(function(action){
        var button=document.createElement('button');
        button.type='button';button.className='preset-btn';button.textContent=action[0];
        button.setAttribute('aria-label',action[0]+': '+item.name+' (simulação '+(index+1)+' de '+visible.length+')');
        button.setAttribute(action[1],item.id);button.addEventListener('click',action[2]);actions.appendChild(button);
      });
      row.append(name,detail,actions);list.appendChild(row);
    });
  }
  function recoveryState(){
    if($('sim-reset'))$('sim-reset').hidden=readable||typeof recoveryRaw!=='string';
  }
  function parseSaved(raw){
    var data=JSON.parse(raw);
    if(!data||data.version!==1||!Array.isArray(data.items)||data.items.length>10)throw Error('Formato inválido');
    var ids=new Set();
    data.items.forEach(function(item){
      if(!item||typeof item.id!=='string'||!item.id||ids.has(item.id)||typeof item.name!=='string'||!item.name.trim()||item.name.length>60||!validSnapshot(item.snapshot))throw Error('Simulação inválida');
      ids.add(item.id);
    });
    return data;
  }
  function copyItem(item){
    var s=item.snapshot;
    return {id:item.id,name:item.name,snapshot:s.mode==='uso'?{mode:'uso',shape:s.shape,values:s.values.slice(),density:s.density}:{mode:'comp',a:s.a,b:s.b,total:s.total,unit:s.unit}};
  }
  function loadSaved(){
    var raw,read=false;
    try{
      raw=localStorage.getItem(storageKey);read=true;
      var data=raw===null?{version:1,items:[]}:parseSaved(raw);
      simulations=data.items;readable=true;knownRaw=raw;recoveryRaw=undefined;
    }catch(error){simulations=[];readable=false;recoveryRaw=read?raw:undefined;feedback('Não foi possível ler as simulações deste navegador. Os dados armazenados não foram alterados.');}
    recoveryState();renderSaved();
  }
  function savingState(active){
    saving=active;
    if($('sim-import-cancel'))$('sim-import-cancel').hidden=!readingImport;
    updateComparisonOutput();
    updateSavedModeFilters();
    if($('save-sim')){$('save-sim').disabled=active;$('save-sim').textContent=active?'Salvando...':'Salvar simulação atual';}
    document.querySelectorAll('[data-sim-restore],[data-sim-remove],[data-sim-rename],[data-sim-update],[data-sim-duplicate],[data-sim-export],#sim-refresh,#sim-export,#sim-export-visible,#sim-reset,#sim-import,#sim-import-file,#sim-search,#sim-mode,#sim-order,#sim-clear-filters,#compare-sim,#compare-swap,#compare-current,#compare-clear,#compare-differences,#compare-percentages').forEach(function(button){button.disabled=active||(button.id==='compare-swap'&&comparisonUsesCurrent);});
  }
  function storageChanged(){
    loadSaved();
    if(readable)feedback('A lista foi alterada em outra aba. Confira os registros atualizados e tente novamente.');
  }
  function storageWrite(write){
    if(saving)return;
    savingState(true);feedback('Salvando simulações...');
    function failed(){feedback('Não foi possível salvar as simulações neste navegador. Tente novamente.');}
    try{
      if(navigator.locks&&typeof navigator.locks.request==='function'){
        navigator.locks.request(storageKey,{mode:'exclusive'},write).catch(failed).finally(function(){savingState(false);});
      }else{
        try{write();}catch(error){failed();}finally{savingState(false);}
      }
    }catch(error){failed();savingState(false);}
  }
  function persist(next,message){
    if(saving)return;
    if(!readable){feedback('Não foi possível acessar as simulações. Os dados armazenados não foram alterados.');return;}
    storageWrite(function(){
      if(localStorage.getItem(storageKey)!==knownRaw){storageChanged();return;}
      var raw=JSON.stringify({version:1,items:next});
      localStorage.setItem(storageKey,raw);knownRaw=raw;
      simulations=next;renderSaved();feedback(message);
    });
  }
  function refreshSaved(){
    if(saving)return;
    loadSaved();
    if(readable)feedback('Lista atualizada. Os campos atuais foram mantidos.');
  }
  function exportSaved(){
    if(saving)return;
    var url,link;
    try{
      var raw=localStorage.getItem(storageKey);
      if(raw===null){feedback('Não há dados armazenados para baixar.');return;}
      url=URL.createObjectURL(new Blob([raw],{type:'application/json;charset=utf-8'}));
      link=document.createElement('a');link.href=url;link.download='simulacoes-resina.json';link.hidden=true;
      document.body.appendChild(link);link.click();
      setTimeout(function(){URL.revokeObjectURL(url);},1000);
      feedback('Download solicitado. Guarde a cópia antes de reiniciar uma lista inválida.');
    }catch(error){if(url)URL.revokeObjectURL(url);feedback('Não foi possível baixar a cópia neste navegador. Os dados não foram alterados.');}
    finally{if(link)link.remove();}
  }
  function exportSimulation(item){
    exportSimulationList([item],'simulacao-resina.json',
      'Download da simulação solicitado. A cópia contém somente o registro da lista carregada.',
      'Não foi possível baixar esta simulação. Os registros e os campos foram mantidos. Tente novamente.');
  }
  function exportVisibleSimulations(){
    if(saving)return;
    var items=visibleSimulations();
    if(!items.length){feedback('Nenhuma simulação visível para baixar.');return;}
    exportSimulationList(items,'simulacoes-visiveis-resina.json',
      'Download das simulações visíveis solicitado.',
      'Não foi possível baixar as simulações visíveis. Tente novamente.');
  }
  function exportSimulationList(items,filename,successMessage,errorMessage){
    if(saving)return;
    var url,link;
    try{
      var raw=JSON.stringify({version:1,items:items.map(copyItem)},null,2)+'\n';
      url=URL.createObjectURL(new Blob([raw],{type:'application/json;charset=utf-8'}));
      link=document.createElement('a');link.href=url;link.download=filename;link.hidden=true;
      document.body.appendChild(link);link.click();
      setTimeout(function(){URL.revokeObjectURL(url);},1000);
      feedback(successMessage);
    }catch(error){
      if(url)URL.revokeObjectURL(url);
      feedback(errorMessage);
    }finally{if(link)link.remove();}
  }
  function resetSaved(){
    if(saving||readable||typeof recoveryRaw!=='string')return;
    var expected=recoveryRaw;
    if(!confirm('Reiniciar a lista salva? Os registros armazenados serão apagados. Baixe uma cópia antes. Os campos atuais serão mantidos.'))return;
    storageWrite(function(){
      if(localStorage.getItem(storageKey)!==expected){storageChanged();return;}
      var raw=JSON.stringify({version:1,items:[]});localStorage.setItem(storageKey,raw);
      knownRaw=raw;simulations=[];readable=true;recoveryRaw=undefined;
      recoveryState();renderSaved();feedback('Lista reiniciada. Os campos atuais foram mantidos.');
    });
  }
  async function importSaved(){
    if(saving)return;
    var input=$('sim-import-file'),file=input.files[0],next,added;
    if(!readable){feedback('A lista atual não pôde ser lida. Confira a cópia local e reinicie a lista inválida antes de importar.');return;}
    if(!file){feedback('Escolha uma cópia JSON para importar.');return;}
    if(file.size>131072){input.value='';feedback('A cópia excede o limite de 128 KiB. Nenhum registro foi alterado.');return;}
    var sequence=++importSequence;readingImport=true;
    savingState(true);feedback('Lendo cópia local...');
    try{
      var text=await file.text();
      if(sequence!==importSequence)return;
      var data=parseSaved(text),incoming=data.items.map(copyItem),additions=[];
      incoming.forEach(function(item){
        var existing=simulations.find(function(current){return current.id===item.id;});
        if(existing&&JSON.stringify(copyItem(existing))!==JSON.stringify(item))throw Error('Conflito de identificação na cópia. Nenhum registro foi alterado.');
        if(!existing)additions.push(item);
      });
      if(simulations.length+additions.length>10)throw Error('A importação ultrapassaria o limite de 10 simulações. Nenhum registro foi alterado.');
      added=additions.length;next=additions.concat(simulations);
    }catch(error){
      if(sequence!==importSequence)return;
      feedback(error.message==='Conflito de identificação na cópia. Nenhum registro foi alterado.'||error.message==='A importação ultrapassaria o limite de 10 simulações. Nenhum registro foi alterado.'?error.message:'Não foi possível importar: cópia inválida ou ilegível. Nenhum registro foi alterado.');return;
    }finally{
      if(sequence===importSequence){input.value='';readingImport=false;savingState(false);}
    }
    if(!added){feedback('Nenhuma simulação nova na cópia. Os registros atuais foram mantidos.');return;}
    if(!confirm('Adicionar '+added+' simulação(ões) da cópia? Os registros atuais e os campos serão mantidos.')){feedback('Importação cancelada. Nenhum registro foi alterado.');return;}
    persist(next,'Cópia importada: '+added+' simulação(ões) adicionada(s). Os campos atuais foram mantidos.');
  }
  function cancelImport(){
    if(!readingImport)return;
    importSequence++;readingImport=false;
    $('sim-import-file').value='';
    savingState(false);
    feedback('Importação cancelada. As simulações salvas e os campos atuais foram mantidos.');
    $('sim-import-file').focus();
  }
  function simulationNameHasContent(value){
    if(!/[^\s\p{Cf}\p{Cc}\p{Default_Ignorable_Code_Point}]/u.test(value))return false;
    // Uma cópia UTF-8 não deve reparar silenciosamente um nome novo.
    for(var index=0;index<value.length;index++){
      var unit=value.charCodeAt(index);
      if(unit>=0xD800&&unit<=0xDBFF){
        var next=value.charCodeAt(++index);
        if(!(next>=0xDC00&&next<=0xDFFF))return false;
      }else if(unit>=0xDC00&&unit<=0xDFFF)return false;
    }
    return true;
  }
  function limitSimulationName(value){
    var result='';
    for(var point of value){
      if(result.length+point.length>60)break;
      result+=point;
    }
    return result;
  }
  function newSimulationId(){
    var base=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),id=base,index=1;
    while(simulations.some(function(current){return current.id===id;}))id=base+'-'+index++;
    return id;
  }
  function saveCurrent(){
    if(saving)return;
    var s=snapshot($('calc-mode-comp').checked?'comp':'uso');
    if(!validSnapshot(s)){feedback('Preencha valores válidos antes de salvar a simulação.');return;}
    if(simulations.length>=10){feedback('Limite de 10 simulações atingido. Remova uma para salvar outra.');return;}
    var name=limitSimulationName($('sim-name').value.trim())||(s.mode==='uso'?shapes[s.shape][0]:'Componentes A:B');
    if(!simulationNameHasContent(name)){feedback('Informe um nome de 1 a 60 caracteres. Os registros não foram alterados.');return;}
    var item={id:newSimulationId(),name:name,snapshot:s};
    persist([item].concat(simulations),'Simulação salva neste navegador.');
  }
  function duplicateSaved(item){
    if(saving)return;
    if(simulations.length>=10){feedback('Limite de 10 simulações atingido. Remova uma para duplicar outra.');return;}
    var name=prompt('Nome da cópia (1 a 60 caracteres):',limitSimulationName('Cópia de '+item.name));
    if(name===null){feedback('Duplicação cancelada. Os registros não foram alterados.');return;}
    name=name.trim();
    if(!simulationNameHasContent(name)||name.length>60){feedback('Informe um nome de 1 a 60 caracteres. Os registros não foram alterados.');return;}
    var copy=copyItem(item);
    copy.id=newSimulationId();copy.name=name;
    persist([copy].concat(simulations),'Simulação duplicada. Os campos atuais e o registro original foram mantidos.');
  }
  function updateSaved(item){
    if(saving)return;
    var s=snapshot($('calc-mode-comp').checked?'comp':'uso');
    if(!validSnapshot(s)){feedback('Preencha valores válidos antes de atualizar a simulação.');return;}
    if(s.mode!==item.snapshot.mode){feedback('Para atualizar, use o mesmo modo da simulação salva.');return;}
    if(JSON.stringify(copyItem(item).snapshot)===JSON.stringify(s)){feedback('Cálculo mantido. As entradas salvas já são iguais às atuais.');return;}
    if(!confirm('Atualizar a simulação "'+item.name+'" com o cálculo atual? As entradas anteriores deste registro serão substituídas. O nome salvo e os campos atuais serão mantidos.')){feedback('Atualização cancelada. Os registros não foram alterados.');return;}
    persist(simulations.map(function(current){return current.id===item.id?{id:current.id,name:current.name,snapshot:s}:current;}),'Simulação atualizada. O nome salvo e os campos atuais foram mantidos.');
  }
  function renameSaved(item){
    if(saving)return;
    var name=prompt('Novo nome da simulação (1 a 60 caracteres):',item.name);
    if(name===null){feedback('Renomeação cancelada. Os registros não foram alterados.');return;}
    name=name.trim();
    if(!simulationNameHasContent(name)||name.length>60){feedback('Informe um nome de 1 a 60 caracteres. Os registros não foram alterados.');return;}
    if(name===item.name){feedback('Nome mantido. Os registros não foram alterados.');return;}
    persist(simulations.map(function(current){return current.id===item.id?{id:current.id,name:name,snapshot:current.snapshot}:current;}),'Simulação renomeada. Os campos atuais foram mantidos.');
  }
  function restore(item){
    if(saving)return;
    var s=item.snapshot;
    $(s.mode==='uso'?'calc-mode-uso':'calc-mode-comp').checked=true;
    if(s.mode==='uso'){$(s.shape).checked=true;shapes[s.shape][1].forEach(function(id,i){$(id).value=s.values[i];});$('uso-density').value=s.density;}
    else{$('comp-ra').value=s.a;$('comp-rb').value=s.b;$('comp-total').value=s.total;$('comp-unit').value=s.unit;}
    $('sim-name').value=item.name;calcUso();calcComp();feedback('Simulação restaurada. Os outros campos foram preservados.');
  }

  function setRatio(a,b){ var A=$('comp-ra'),B=$('comp-rb'); if(A)A.value=a; if(B)B.value=b; calcComp(); }

  function wire(){
    var i;
    var usoIn=document.querySelectorAll('.uso-in');
    for(i=0;i<usoIn.length;i++) usoIn[i].addEventListener('input',calcUso);
    var shapes=document.querySelectorAll('input[name="calc-shape"]');
    for(i=0;i<shapes.length;i++) shapes[i].addEventListener('change',calcUso);
    var compIn=document.querySelectorAll('.comp-in');
    for(i=0;i<compIn.length;i++){ compIn[i].addEventListener('input',calcComp); compIn[i].addEventListener('change',calcComp); }
    var pb=document.querySelectorAll('.preset-btn[data-ra][data-rb]');
    for(i=0;i<pb.length;i++){ (function(btn){ btn.addEventListener('click',function(){ setRatio(parseFloat(btn.getAttribute('data-ra')),parseFloat(btn.getAttribute('data-rb'))); }); })(pb[i]); }
    calcUso(); calcComp();
    if($('save-sim')){$('save-sim').addEventListener('click',saveCurrent);loadSaved();
      var locking=false;try{locking=!!(navigator.locks&&navigator.locks.request);}catch(error){}
      if(!locking&&$('sim-storage-note'))$('sim-storage-note').textContent='Neste navegador, use uma única aba para salvar simulações.';
    }
    if($('sim-search'))$('sim-search').addEventListener('input',filterSaved);
    if($('sim-mode'))$('sim-mode').addEventListener('change',filterSaved);
    if($('sim-shape'))$('sim-shape').addEventListener('change',filterSaved);
    if($('sim-unit'))$('sim-unit').addEventListener('change',filterSaved);
    updateSavedModeFilters();
    if($('sim-order'))$('sim-order').addEventListener('change',filterSaved);
    if($('sim-clear-filters'))$('sim-clear-filters').addEventListener('click',clearSavedFilters);
    if($('sim-refresh'))$('sim-refresh').addEventListener('click',refreshSaved);
    if($('sim-export'))$('sim-export').addEventListener('click',exportSaved);
    if($('sim-export-visible'))$('sim-export-visible').addEventListener('click',exportVisibleSimulations);
    if($('sim-reset'))$('sim-reset').addEventListener('click',resetSaved);
    if($('sim-import'))$('sim-import').addEventListener('click',importSaved);
    if($('sim-import-cancel'))$('sim-import-cancel').addEventListener('click',cancelImport);
    if($('compare-differences'))$('compare-differences').addEventListener('change',function(){if(!saving)clearComparison('Opção de diferenças alterada. Compare novamente.');});
    if($('compare-percentages'))$('compare-percentages').addEventListener('change',function(){if(!saving)clearComparison('Opção de variação percentual alterada. Compare novamente.');});
    if($('compare-export'))$('compare-export').addEventListener('click',exportComparison);
    if($('compare-copy'))$('compare-copy').addEventListener('click',copyComparison);
    if($('compare-swap'))$('compare-swap').addEventListener('click',swapComparison);
    if($('compare-clear'))$('compare-clear').addEventListener('click',resetComparison);
    if($('compare-current'))$('compare-current').addEventListener('click',function(){compareSaved(true);});
    ['calc-mode-uso','calc-mode-comp'].forEach(function(id){if($(id))$(id).addEventListener('change',invalidateCurrentComparison);});
    if($('compare-mass-unit'))$('compare-mass-unit').addEventListener('change',function(){clearComparison('Unidade de comparação alterada. Compare novamente.');});
    if($('compare-sim')){$('compare-sim').addEventListener('click',compareSaved);['compare-first','compare-second'].forEach(function(id){$(id).addEventListener('change',function(){clearComparison('Seleção alterada. Compare novamente.');});});}
  }

  /* espera o conteúdo existir (na Tray o conteúdo pode carregar via AJAX) */
  var tries=0;
  function boot(){
    if(document.querySelector('.calc-container')){ wire(); return; }
    if(tries++ < 40){ setTimeout(boot, 250); }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot);
  else boot();
})();
