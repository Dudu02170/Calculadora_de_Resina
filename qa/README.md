# Automação da calculadora
JavaScript + Selenium WebDriver, Chrome e Node.js 22+. Execute:
```sh
cd qa
npm install
npm test
```
HEADLESS=false npm test abre o navegador. O servidor é iniciado automaticamente em 127.0.0.1 com porta livre; cada cenário recebe uma sessão limpa.
Cobertura: seis formatos, conversão mm/cm, densidade, medidas inválidas, divisão A:B, preset e kg.
Os resultados esperados são exemplos numéricos independentes da implementação.
Relatório JUnit em reports/results.xml e screenshot/HTML/URL nas falhas. GitHub Actions executa nos PRs.
Não testa o checkout da Tray nem a precisão física da densidade informada. Não acessa produção.
Referências: https://www.selenium.dev/selenium/docs/api/javascript/ e https://nodejs.org/api/test.html

## Simulações salvas
Total vigente: 37 cenários Selenium, mantendo os 23 anteriores. Quatorze novos casos validam salvamento/restauração dos seis formatos (incluindo densidade diferente da padrão), três unidades de componentes com proporção e preservação do outro modo, recusa de entradas inválidas/resultado obsoleto, nome literal, remoção com cancelamento e preservação de outra simulação, limite de dez, erro de quota seguido de recuperação e dados corrompidos sem sobrescrita.

O servidor entrega calc.html/calc.js reais sem transformação. Os registros usam localStorage real do Chrome em origem loopback isolada; refresh valida persistência na mesma sessão/origem do navegador. No caso de quota, apenas o teste substitui temporariamente Storage.prototype.setItem para lançar erro e depois restaura o método. No caso de corrupção, grava dados fictícios no armazenamento local da sessão. Não é backend, conta/sincronização, garantia de armazenamento permanente ou integração Tray. Nenhuma dependência adicionada.

As fórmulas foram centralizadas para tela e simulações usarem o mesmo cálculo; apenas resultados positivos/representáveis são aceitos. Verificação local dos helpers reais cobriu seis massas de referência, densidade, proporção e rejeição de zero/overflow. Sintaxe e diff --check locais; execução completa do navegador deve ser conferida no Actions do PR da funcionalidade. Não foi criado backend Java inexistente.

## Comparação lado a lado
Total vigente: 43 cenários Selenium (37 anteriores + seis novos). Tabela compara dois registros distintos do mesmo modo; componentes exigem a mesma unidade. Não converte ou persiste resultados. Exibe formato/medidas/densidade/kg ou proporção/total/A/B, recalculando com os mesmos helpers. Rejeições apresentam mensagem e não deixam tabela antiga. Mudar seleção ou lista limpa resultados; cancelar remoção preserva a comparação.

Testes verificam valores de referência independentes, nomes como texto, campos e localStorage intactos após consulta, três unidades, combinações recusadas e remoção/cancelamento com seleção preservada quando possível. Não invocam funções internas da aplicação. localStorage é real no Chrome isolado; sem backend, dependências novas, conversão de unidades ou integração Tray. Sintaxe/diff --check locais e evidência final no Actions do PR #2.

## Proteção de gravação entre abas
Total vigente: 46 cenários Selenium (43 anteriores + três novos). Salvar/remover verificam a versão bruta lida da lista antes de gravar. Conflito recarrega os registros e pede nova tentativa, mantendo campos atuais. Com Web Locks, a seção conferência/escrita usa exclusão mútua para abas cooperantes; sem API, há somente a verificação sequencial, com orientação para usar uma aba.

Testes abrem duas abas reais compartilhando origem/storage, validam conflito/retry em salvar/remover e retêm um lock real para enfileirar duas gravações e impedir repetição local. O fallback é testado desativando navigator.locks apenas na sessão QA. O storage não foi substituído por mock. Os 43 cenários anteriores aguardam o fim de Salvando... ao gravar/remover; todas as expectativas de valores, persistência, comparação e erros permanecem. Não valida outros escritores ignorando o protocolo, versões antigas, navegadores distintos ou dispositivos. Verificação local do persist antigo confirmou perda da lista externa com adaptador mínimo; não é evidência de integração. Resultado real do navegador no Actions do PR #2.

## Cópia local e reinício de lista inválida
Total vigente: 49 Selenium (46 anteriores + três novos). Baixar cópia local usa Blob/URL/download do navegador para o texto atual da chave da calculadora, válido ou inválido, sem regravar. Reiniciar lista inválida exige confirmação, preserva formulário/outras chaves e só grava vazio se o conteúdo observado não mudou sob o mesmo protocolo de lock. Não oferece reset quando o acesso falha ou a lista já é válida.

Chrome recebe diretório de download isolado por cenário por setUserPreferences; o teste aguarda um arquivo JSON novo concluído e lê seu conteúdo real pelo Node, sem mock de Blob/URL ou validação somente do clique. Cobre dados válidos, texto corrompido, cancelamento/recuperação com campos/cópia preservados e conflito após outra aba corrigir a lista. Asserções anteriores e servidor não foram alterados. O navegador somente solicita download na aplicação; confirmação de arquivo concluído é evidência específica do Chrome/CI, não garantia geral. Este download não faz upload; importação explícita separada abaixo. Relatórios/downloads fictícios no artefato Actions. Referências consultadas: https://www.selenium.dev/selenium/docs/api/javascript/module-selenium-webdriver_chromium-Options.html e https://developer.mozilla.org/en-US/docs/Web/API/HTMLAnchorElement/download.

## Importação local
Total vigente: 63 Selenium (49 anteriores + 14 novos). Seleciona arquivo real pelo input usando WebDriver/sendKeys; inclui round trip do arquivo realmente baixado pelo Chrome, sem substituir FileList/Blob ou chamar funções internas. Reutiliza validação do armazenamento, aceita até 128 KiB e confirma apenas registros novos. IDs repetidos idênticos são ignorados; conflitos, conteúdo inválido e total combinado acima de dez recusam tudo. Campos/resultados desconhecidos não são importados. Mantém formulário e registros atuais, exige recuperação explícita se a lista atual estiver inválida.

Casos: round trip dos dois modos e valores restaurados; ausência/vazio/cancelamento/retry; cinco formatos de arquivo inválido; tamanho exato/excedido; limite combinado; conflito de ID; quota simulada/retry; conflito real entre abas e espera sob Web Lock real; corrupção atual protegida; recálculo sem confiar em resultados do arquivo. Os 49 cenários anteriores mantêm as asserções. Arquivos de entrada/download fictícios em reports/downloads/, JUnit em reports/results.xml, ambos no artefato do Actions. Não há upload a serviço externo, backend Java ou validação Tray. Outros navegadores pendentes; limites de concorrência descritos em CONTINUITY.md. APIs consultadas: https://developer.mozilla.org/en-US/docs/Web/API/Blob/text e https://www.selenium.dev/documentation/webdriver/elements/file_upload/.

## Renomear registros salvos
Total vigente: 67 Selenium (63 anteriores + quatro novos). Renomear altera somente o nome salvo após trim, de 1 a 60 caracteres; mantém ID, ordem, quantidade, entradas e campos atuais. Cancelamento, vazio, excesso e nome igual não gravam. Atualiza opções por ID e limpa comparação obsoleta. Mesma conferência/lock de persist; ação fica bloqueada durante operações ocupadas.

Regressões usam prompt real do navegador: texto literal/trim, ID/ordem/outro registro/campos preservados, comparação/refresh/restauração, cancelamento/vazio/61/60 caracteres/nome igual, quota simulada/retry e duas abas com Web Lock real, conflito/retry sem perda do nome externo. Os 63 anteriores mantêm as asserções. Não chama funções internas nem substitui storage/locks; somente a falha de quota é injetada. Resultado final no Actions do PR #2; sem backend Java, outros navegadores ou integração Tray.


Atualização manual da lista: quatro cenários Selenium adicionais, total 71, cobrem alterações entre abas sem perda de rascunho, lista inválida/corrigida/removida, falha de leitura/retry e bloqueio sob Web Lock real. Monitora zero gravações durante Atualizar lista salva. Os 67 anteriores permanecem; servidor/fixture/dependências não mudam. Storage/abas/lock reais em Chrome isolado; somente falha de leitura é simulada. Não valida Tray ou outros navegadores.

## Atualizar as entradas do registro
Total vigente: 75 Selenium (71 anteriores + quatro novos). Atualizar com cálculo atual preserva identidade/nome/ordem, mantém rascunho e substitui só entradas após confirmação, no mesmo modo. Casos: lista cheia com comparação/refresh/restauração e massa independente; componentes com nova proporção/total/unidade; rejeições/cancelamento/entradas iguais e quota/retry; conflito entre abas sob lock real e retry. Sem alteração no servidor ou fixture; somente quota injetada. Limites em CONTINUITY.md; CI/JUnit no PR #2.

## Estabilidade numérica dos componentes
Total vigente: 78 Selenium (75 anteriores + três novos). Cobrem soma/produto intermediário grande, produto pequeno representável, três unidades, salvar/comparar/restaurar e rejeição de resultado não representável sem alterar registros. A precisão visual existente é preservada, inclusive arredondamento de quantidades muito pequenas. Sem alterações de fixture, dependências ou asserções anteriores. Critérios e limites em CONTINUITY.md; resultados reais no PR #2.

## Densidade explicitamente válida
QA-CALC-003: total vigente 81 Selenium (78 anteriores + três novos). Zero nos seis formatos, negativo e vazio não assumem densidade padrão; impedem cálculo/salvamento/atualização sem perder registro ou rascunho. Correção válida restaura resultado/valor salvo; componentes continuam independentes. O padrão inicial 1,1 permanece. Campos vazios usam Backspace nativo para disparar input, sem mudar suporte/asserções anteriores. Fixtures, dependências e schema intactos. Critérios/limites em CONTINUITY.md; resultado final no PR #2/Actions.

## Massa com intermediários grandes/pequenos
QA-CALC-004: 84 Selenium previstos, com 81 anteriores e três novos. Cobrem seis formatos e referências de massa, salvar/comparar/restaurar entradas grandes, produto pequeno representável, rejeição quando o resultado final não cabe no Number e recuperação de cálculo normal. UI/Storage reais no Chrome isolado; valores extremos são vetores numéricos, sem validação física/Tray. Servidor, suporte, fixtures, dependências e asserções anteriores preservados. Critérios em CONTINUITY.md e resultado/logs no Actions/PR #2.

## Comparação em arquivo TXT
Baixar comparação (.txt) copia somente a tabela válida exibida, com nomes/entradas/resultados e unidades originais/comum, sem gravar Storage ou perder rascunho. Troca de seleção/unidade, refresh ou comparação inválida desabilitam a cópia antiga. Três Selenium novos, 90 previstos com 87 anteriores intactos: download real de uso literal e componentes g/kg, conteúdo integral com referências independentes, invalidação e falha de URL com retry. Chrome baixa e Node lê arquivos TXT; somente o caminho de URL rejeitada é injetado. Suporte, fixtures, dependências e JSON de importação inalterados. Mensagem do produto afirma solicitação, não conclusão; TXT não é importável. Critérios/limites em CONTINUITY.md e evidência final no Actions/PR #2.

## Parcela menor dos componentes (QA-CALC-005)
92 Selenium previstos: dois novos e os 90 anteriores intactos. Proporções muito desbalanceadas não perdem uma parcela representável só pela subtração total−A. Testam orientações inversas em g/ml/kg, valores independentes, salvar/comparar/restaurar, parcela positiva abaixo da precisão visual e recusa quando realmente fora do Number. Sintaxe/funções isoladas: 272 resultados válidos anteriores idênticos e 146 vetores recuperados. Suporte/fixtures/dependências e asserções anteriores preservados. Não valida proporção física, precisão arbitrária, outros navegadores ou Tray; critérios/limites em CONTINUITY.md e resultado/logs no Actions/PR #2.

## Buscar e filtrar simulações salvas
95 Selenium previstos: 92 anteriores intactos e três novos. Busca por nome normalizada e modo combinados, contagem/vazio/limpeza/foco, comparação/TXT/opções/cálculo/storage preservados; ações por ID em lista filtrada, renomeação/refresh/remoção sem perder campos ou atingir outro registro; filtros bloqueados sob Web Lock real e preservados após salvar. Suporte, fixtures, dependências e asserções anteriores intactos. Sintaxe e sete verificações do render real com DOM mínimo aprovadas; resultado integral/logs no Actions/PR #2. Não é validação de Tray/checkout, outro navegador ou backend Java. Critérios em CONTINUITY.md.

## Ordenação por nome da lista salva
98 Selenium previstos: três novos preservam os 95 anteriores. Conferem ordem salva versus nome/números/acentos, filtros/vazio/limpeza, comparação/TXT/rascunho/Storage intactos; ações por ID com renomeação/refresh/remoção; seletor bloqueado durante Web Lock e ordem reaplicada só na projeção. Quatro casos isolados do render real e sintaxe aprovados; conferir execução integral/logs no Actions/PR #2. Sem preferência persistida, schema/protocolo ou dependência nova. Critérios/limites em CONTINUITY.md.

## Inverter comparação de simulações
Três Selenium novos (101 previstos, 98 anteriores intactos) cobrem teclado, inversão das colunas/TXT real e retorno, unidades comuns g/kg, validações de pares e Web Lock real. Conferem resultados independentes, filtros/ordem, rascunho, armazenamento completo e zero escrita de consulta. Botão/handler bloqueiam durante gravação/importação; fórmulas, suporte, fixtures, dependências e protocolo intactos. Critérios/limites em CONTINUITY.md; resultado/logs no Actions/PR #2.

## Duplicação de simulações salvas
Três Selenium novos (104 previstos, 101 anteriores intactos) cobrem duplicação do snapshot salvo com ID/nome próprios e cálculo atual intacto, nome literal/filtros/ordem/recarga, cancelamento/nome inválido/limite dez, falha de Storage e retry, Web Lock real e revisão externa preparada antes da escrita. Fórmulas, suporte, fixtures, dependências e protocolo de persistência intactos. Critérios/limites em CONTINUITY.md; conferir resultado integral/logs no Actions/PR #2. Não valida Tray/checkout nem sincronização automática.


## Baixar JSON de uma única simulação
Baixar JSON em cada registro solicita simulacao-resina.json UTF-8 com version:1/items e somente aquele ID/nome/snapshot reconhecido. Compatível com Importar cópia existente, sem incluir outras simulações ou resultados prontos. Usa a lista carregada em memória, não os campos atuais nem uma nova leitura de Storage; atualizar lista continua explícito para receber alterações externas. Não é uma cópia completa para recuperar armazenamento inválido: Baixar cópia local mantém seu fluxo anterior.

Download não restaura, grava, renomeia ou altera filtros/ordem/comparação/TXT/rascunho. Erro de criação/solicitação informa falha, mantém dados e permite repetir. Link temporário é removido e URL é liberada. Botão/handler ficam bloqueados durante gravação ou leitura de importação, como as outras ações.

Aceitação: três Selenium novos, 107 previstos com os 104 anteriores intactos. Uso com nome literal e rascunho diferente baixa JSON real com getItem negado, zero leituras/escritas, comparação/filtros/ordem/rascunho preservados. Componentes g/ml/kg baixam snapshots literais; arquivo realmente baixado é reimportado após remover só seu registro e repetir não duplica, com recálculo de referência. Falha de URL/recuperação, Web Lock real e leitura local de importação retida verificam bloqueio de eventos e retomada, sem downloads/escritas indevidos. Suporte, fixtures, fórmulas, schema/protocolo e dependências intactos; conferir resultado/logs integrais no Actions/PR #2.

Limites: cópia do registro na lista carregada, que pode estar desatualizada até Atualizar lista salva; não sincroniza outras abas ou garante conclusão do download. UI/Storage/Web Lock/downloads reais em Chrome isolado; falhas negativas e retenção de File.text controladas só nos testes. Até dez registros, sem backend Java existente, Tray/checkout, outros navegadores/file://, dado real, serviço/dependência nova ou migração. Branch feat/simulacoes-salvas dependente do PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## Comparação com cálculo atual
Três Selenium novos, 110 previstos, preservam os 107 anteriores: primeira salva versus snapshot atual sem ler/gravar Storage; tabela/TXT identificado, modos/validação/conversão g/kg, invalidação por edição/modo/formato/restauração, filtros/seletores/rascunho intactos, Web Lock e leitura controlada de importação. Comparação entre salvas mantém comportamento anterior. Fórmulas/suporte/fixtures/dependências/protocolo intactos. Sintaxe/sondagem real isolada aprovadas; conferir Actions/logs no PR #2. UI/Storage/download/Web Lock reais no Chrome isolado; não valida Tray, precisão física ou outros navegadores. Critérios/limites em CONTINUITY.md.


## Diferenças opcionais entre simulações
Três Selenium novos (113 previstos, 110 anteriores intactos) cobrem sinais/zero/TXT UTF-8 real e consulta sem Storage, tabela/filtros/campos preservados, g/kg/ml com referências independentes e recusa de conversão volume/massa, cálculo atual/edição e bloqueio em Web Lock. Sintaxe app/specs e comparador real isolado com DOM mínimo aprovados, preservando saída padrão anterior; conferir Actions/PR #2. Fórmulas/schema/protocolo/suporte/adaptadores/dependências intactos. Critérios e limites em CONTINUITY.md; sem backend Java, Tray/checkout, dado real, serviço externo ou precisão arbitrária.


## Variação percentual opcional — 14/12/2026
Três Selenium novos (116 previstos, 113 anteriores preservados) verificam padrão desligado/TXT anterior, opção por teclado/invalidação/TXT real, +100% e inversão −50%, igualdade/zero arredondado, consulta com getItem negado e zero escritas, filtros/campos preservados; componentes com proporções distintas em g/kg, ml/ml e recusa ml/massa; cálculo atual/edição e bloqueio durante Web Lock real. Conferir resultado integral e logs no Actions/PR #2. Sintaxe aprovada; sondagem do helper real valida quatro referências, inclusive resultado não representável, com substitutos matemáticos de mass/components: não é teste de navegador nem integração.

Sem mudanças de fórmulas, schema, dependências ou suporte. UI/Storage/download/Web Lock no Chrome isolado; sem backend Java existente, Tray, precisão física/arbitrária, produção ou outros navegadores. Branch de trabalho fora da main.


## 15/12/2026 — Limpar comparação
A ação Limpar comparação zera primeira/segunda seleção, tabela e TXT preparado e devolve foco à primeira simulação. Preserva unidade comum, opções de diferenças/percentuais, filtros/ordem da lista, registros e cálculo/nome atuais. Usa a invalidação existente, inclusive liberando o estado de comparação com cálculo atual. Não lê/grava Storage nem baixa arquivo. Durante gravação ou leitura de importação, botão e handler ficam bloqueados; a ação retorna ao encerrar.

Aceitação: três Selenium novos, 119 previstos, com os 116 anteriores literalmente preservados. Cobrem teclado/foco e TXT antigo bloqueado, consulta com leitura de Storage negada/zero escritas, rascunho e filtros intactos, limpeza repetida/seleção incompleta e recuperação, componentes g/kg com opções preservadas e bloqueio em Web Lock real/leitura File.text retida com importação cancelada. Sintaxe aprovada e quatro verificações locais do handler real com DOM mínimo (sem navegador). Conferir execução integral e logs no Actions/PR #2.

Limites: Chrome isolado, Storage/Web Lock e downloads reais; falha de leitura e retenção de File.text controladas só nos testes. Não sincroniza outras abas nem muda fórmulas, schema/protocolo, suporte, fixtures ou dependências. Sem backend Java compatível, Tray/checkout, outros navegadores, migração, produção ou serviços novos. Branch feat/simulacoes-salvas → qa/test-automation, dependente do PR #1 aberto e fora da main; sem merge automático.
