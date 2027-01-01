# Simulações salvas — entrega e continuidade

## Entrega e aceitação
- Guardar até dez simulações do modo atual, com nome opcional de até 60 caracteres. Salvar não modifica os campos atuais nem descarta registros antigos para abrir espaço.
- Guardar somente entradas: modo, formato/medidas/densidade ou proporção/total/unidade. Recalcular resultados com as mesmas funções usadas pela tela, sem confiar em resultados gravados.
- Restaurar o modo, formato e campos salvos; manter os campos do outro modo. Suportar os seis formatos e g/ml/kg já existentes.
- Dados locais na chave colmeia.resina.simulations.v1, formato version:1/items. Refresh na mesma origem mantém a lista; não há backend, conta ou sincronização entre dispositivos.
- Nome renderizado por textContent. Remoção exige confirmação e preserva outras simulações/campos.
- Entradas inválidas e resultados não representáveis não são salvos. Falha de escrita preserva lista anterior e informa erro/retry; leitura inválida bloqueia escrita para não sobrescrever dados antigos. Não apaga registros corrompidos automaticamente; reinício opcional exige confirmação e oferece cópia local.

## Como testar
cd qa && npm install && npm test, com Node 22 e Chrome. São 81 Selenium (78 anteriores + três novos de validação explícita da densidade). Estado/CI final no PR da funcionalidade. Asserções usam resultados numéricos de referência e o formulário real. localStorage real em Chrome isolado; injeção de erro de escrita somente no teste.

## Dependência e limites
Parte de qa/test-automation, PR #1 ainda aberto. Revisar/integrar a suíte antes de retargetar a funcionalidade para main. Sem merge automático ou force-push, sem duplicar a suíte. Não há AGENTS.md no checkout ou ancestrais consultados.
A persistência depende da origem/permissão/quota do navegador e pode ser apagada ao limpar dados do site. file:// e embedding/checkout Tray não foram validados. Não valida durabilidade entre perfis/dispositivos ou densidade física. A proteção entre abas atuais tem o escopo descrito abaixo. Sem dados ou credenciais reais e sem serviços externos. Não há backend Java neste produto.

## Próximos passos
1. Comparação lado a lado entregue para o mesmo modo; componentes mantêm unidades originais por padrão e agora permitem unidade comum explícita g/kg. Conversão entre massa/volume continua fora do escopo.
2. Validar outros navegadores. Cópia, reinício e importação validada entregues abaixo; não há reparo/importação automática. Versões antigas/outros escritores continuam fora do protocolo de abas.

## Comparação de duas simulações
Seleções exigem registros distintos existentes e o mesmo modo. Uso permite diferentes formatos, mostrando medidas com cm/mm, densidade e massa em kg; componentes mostram proporção, total e A/B somente na mesma unidade g/ml/kg. Nenhuma conversão automática, gravação ou alteração do formulário. Cabeçalhos e valores usam textContent; tabela tem caption/headers e rolagem horizontal em espaços estreitos.

Recalcula pelos helpers existentes a partir das entradas salvas, sem confiar em resultados serializados. Trocar seleção ou atualizar a lista limpa a tabela para evitar resultado obsoleto. Cancelar remoção preserva comparação; remover selecionado limpa sua seleção, mantém o outro registro/seleção e o formulário.

Seis novos cenários Selenium: formatos com cm/mm/densidade/massas independentes e nome literal, componentes em cada uma das três unidades, recusa de seleção incompleta/mesmo registro/modos ou unidades diferentes, limpeza após seleção/remoção. Conferem armazenamento e campos antes/depois. Os 37 anteriores e o servidor de QA foram preservados. Não valida conversões entre unidades, comparação após concorrência entre abas ou integração Tray. Evidência final no PR #2/Actions.

## QA-CALC-001 — Cópia desatualizada sobrescrevia lista de outra aba
Reconfirmado em 32ca699 por inspeção e execução isolada de persist: a função escreve a lista em memória sem reler o armazenamento. Com lista externa A e cópia local B, a escrita anterior substitui A por B. A verificação isolada usa adaptador mínimo, não navegador real.

Entregue: antes de escrever, confere o conteúdo bruto conhecido com o atual. Conflito recarrega a lista, limpa comparação obsoleta e informa nova tentativa, sem alterar o formulário ou sobrescrever registros. Salvar/remover usam a mesma proteção. Quando disponível, navigator.locks.request serializa a conferência e escrita das abas cooperantes na mesma origem. A UI mostra Salvando... e bloqueia salvar/remover durante espera. Sem API, mantém a conferência antes da escrita e orienta usar uma única aba; esse fallback não garante exclusão mútua entre escritas simultâneas.

Aceitação: três novos cenários Selenium com duas abas da mesma sessão/origem: salvamento/remoção com cópia antiga e retry preservando registros; fila sob Web Lock real retido pelo teste, repetição bloqueada e dois escritores sem perda; ausência da API simulada com detecção de conflito sequencial. Os 43 anteriores mantêm as asserções, apenas aguardando o fim do estado ocupado na UI ao salvar/remover. localStorage e locks são reais no Chrome em loopback, sem backend ou novos serviços/dependências.

Limites: protocolo entre abas desta versão; não controla escritores externos/versões antigas que ignorem o lock, perfis/dispositivos ou processos fora da origem. Não há refresh passivo: consultas em aba ociosa mantêm sua cópia até reload ou tentativa de escrita. Falha/corrupção continua sem sobrescrita. Web Locks requer suporte/contexto apropriado; outros navegadores, file:// e Tray continuam pendentes. Referência consultada: https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API. Evidência final no PR #2/Actions. Como testar: cd qa && npm install && npm test (Node 22 e Chrome).

## Cópia local e recuperação explícita
Baixar cópia local lê somente a chave da calculadora no momento do clique e solicita um arquivo simulacoes-resina.json com o conteúdo textual UTF-8, sem parse/normalização. Não afirma que o navegador concluiu o download nem importa/corrige o arquivo. Ausência de dados e falha de acesso são informadas sem alteração do armazenamento.

Reiniciar lista salva aparece somente após leitura bem-sucedida de conteúdo inválido. Não aparece em lista válida ou quando o armazenamento está inacessível. A confirmação informa o apagamento dos registros e orienta baixar cópia antes; cancelar mantém dados. Usa a mesma fila de escrita/lock e confere o conteúdo inválido observado antes de substituir pela lista vazia versionada. Se mudou em outra aba, recarrega e recusa o reinício. Mantém formulário, outras chaves e libera salvamento após sucesso.

Três novos cenários Selenium, total 49: download real no Chrome e conteúdo igual ao storage sem alterar formulário; cópia de texto inválido, cancelamento/reinício, preservação de campos/outra chave/cópia em arquivo e retomada de salvar; conflito com lista corrigida por outra aba sem apagamento. O suporte QA define diretório de downloads isolado por cenário e os testes aguardam o arquivo concluído no sistema de arquivos, sem simular Blob/URL/clique. Dados são fictícios; os 46 anteriores mantêm as asserções.

Limites: download depende do navegador/permissões e deve ser conferido pelo usuário antes de reiniciar. Reinício descarta o conteúdo inválido somente por decisão explícita, sem repará-lo; a cópia permanece um arquivo local, sem upload ou sincronização; importação explícita descrita abaixo. Outros navegadores, file:// e Tray não foram validados. A proteção entre abas mantém os limites do protocolo descrito acima. Como testar: cd qa && npm install && npm test (Node 22 e Chrome), evidências e cópias fictícias em qa/reports/ no artefato do Actions do PR #2.

## Importação local de cópias válidas
Entrega: controle de arquivo rotulado e botão Importar cópia. Lê somente o arquivo escolhido, JSON UTF-8 de até 128 KiB, sem HTTP/serviços novos. Reutiliza a validação version:1/items do armazenamento: até dez IDs únicos, nomes válidos e entradas positivas/representáveis dos formatos/unidades existentes. Campos desconhecidos e resultados fornecidos pelo arquivo são descartados; resultados continuam calculados pelos helpers da tela.

Aceitação: valida o arquivo inteiro antes de propor gravação. Adiciona novos registros na ordem do arquivo antes dos atuais, sem modificar registros atuais nem formulário. IDs existentes com nome/entradas idênticos são ignorados; ID com conteúdo diferente recusa tudo. Total combinado acima de dez também recusa tudo, sem descarte ou importação parcial. Cópia vazia/repetida informa que não há registros novos. Confirma a quantidade antes de gravar; cancelar mantém tudo. Limpa a seleção de arquivo para permitir nova tentativa.

Leitura mantém salvar/remover/exportar/reiniciar/importar ocupados; escrita usa persist e a mesma conferência/lock das demais operações. Conflito entre abas recarrega lista e recusa a operação; exige escolher o arquivo novamente para tentar. Falha de escrita mantém lista anterior. Lista atual ilegível/inválida não é substituída por importação: orienta conferir cópia e reiniciar explicitamente antes.

Regressões: 14 novos Selenium, total 63, preservando os 49 anteriores. Arquivos reais no input via WebDriver: round trip de cópia realmente baixada (dois modos), preservação, repetição sem duplicação e restauração com valores independentes; sem arquivo/vazio/cancelamento/retry; JSON quebrado, versão desconhecida, IDs repetidos, dimensão textual e formato desconhecido sem adição parcial; tamanho exato de 128 KiB e excesso; limite combinado; conflito de ID; quota injetada e recuperação; duas abas com lock real retido, conflito e retry; armazenamento atual corrompido; descarte de resultados/campos desconhecidos com recálculo. Não injeta FileList/Blob nem chama funções internas. Somente o erro de quota é simulado; armazenamento, leitura de arquivo, download e locks são reais no Chrome de QA.

Limites: não repara cópias inválidas, não faz merge de versões conflitantes nem substitui registros pelo ID. Sem sincronização/servidor/backend Java, outros navegadores e Tray pendentes. Mantém os limites do protocolo entre abas. Como testar: cd qa && npm install && npm test (Node 22/Chrome). Resultados finais no PR #2/Actions; arquivos são fictícios e ficam com JUnit em qa/reports/ no artefato. Referências de API: https://developer.mozilla.org/en-US/docs/Web/API/Blob/text e https://www.selenium.dev/documentation/webdriver/elements/file_upload/.

## Renomear uma simulação salva
Entrega: botão Renomear em cada registro. O prompt usa o nome salvo como valor inicial; cancelar, nome vazio após trim, mais de 60 caracteres ou nome igual não gravam. Nome válido altera somente o nome do registro, mantendo ID, entradas, ordem, quantidade, outros registros e formulário atual (incluindo nome do rascunho). Não exige restaurar/recalcular/recriar a simulação. Lista, opções e cabeçalhos continuam usando texto; renomear limpa a comparação antiga e mantém as seleções por ID para refazer a consulta.

Aceitação: persist usa a mesma conferência/lock das demais operações. Botões Renomear ficam desabilitados enquanto há leitura/escrita ocupada; erro de quota preserva nome/lista e permite retry. Aba desatualizada não sobrescreve nome alterado por outra aba: recarrega a lista, mantém campos e pede nova tentativa. Refresh e Restaurar usam o novo nome sem mudar os valores calculados.

Quatro regressões Selenium, total 67, com os 63 anteriores intactos: nome literal/trim, preservação/ordem/ID/formulário, comparação atualizada e refresh/restauração; cancelamento/vazio/61 caracteres/nome igual/limite de 60; quota simulada/retry; duas abas e espera sob Web Lock real, conflito e retry sem sobrescrever nome externo. UI, prompt, storage e lock reais no Chrome isolado; somente quota é simulada. Sintaxe/diff locais; evidência final no PR #2/Actions. Como testar: cd qa && npm install && npm test (Node 22 e Chrome).

Limites: renomear não edita medidas/proporção, não sincroniza dispositivos nem resolve automaticamente versões concorrentes. Importar uma cópia antiga com mesmo ID e nome diferente continua recusando conflito, por decisão explícita de preservação. Outros navegadores e Tray pendentes; sem backend Java ou serviços novos.


## Atualizar lista salva sem perder o cálculo em andamento

Entrega: botão Atualizar lista salva relê somente a chave das simulações, usando o mesmo leitor/validador da abertura da página. Exibe inclusões/renomeações/remoções de outra aba sem recarregar a página nem escrever no armazenamento. Mantém medidas, proporção, modo, unidade, resultados atuais e nome do rascunho; atualiza opções da comparação e limpa tabela obsoleta. Não é atualização passiva nem sincronização entre dispositivos.

Aceitação: lista válida atualiza a revisão conhecida para uma próxima gravação explícita; conteúdo inválido bloqueia escrita e oferece recuperação existente, sem reparar/apagar automaticamente. Remoção da chave mostra lista vazia, sem gravar uma substituta. Falha de leitura informa erro e permite tentar novamente; não oferece reinício quando a chave não foi lida. Durante leitura/importação ou gravação em espera o botão fica bloqueado pelo estado ocupado existente.

Quatro regressões Selenium novas (71 no total): duas abas com inclusão/renomeação/remoção pela UI, comparação atualizada, campos preservados e próxima gravação sem perda; fixtures externas inválida/corrigida/chave removida e outra chave preservada; falha de leitura injetada/retry; Web Lock real e estado ocupado. Leituras manuais são monitoradas para confirmar zero setItem/removeItem/clear. Simulações e mudanças de outra aba usam storage real; somente falha de leitura é injetada. Os 67 cenários anteriores permanecem ativos. Resultado/logs finais no PR #2/Actions.

Limites: leitura representa o instante do clique. Proteção de gravação existente continua exigindo nova tentativa se outra aba mudar depois. Sem garantia entre escritores que ignorem o protocolo, perfis/dispositivos ou Tray. Sem backend Java, serviços novos ou dados reais. Como testar: cd qa && npm install && npm test.

## Atualizar entradas de uma simulação salva
Botão Atualizar com cálculo atual substitui somente snapshot do registro após confirmação explícita, mantendo ID/nome/ordem/quantidade e todos os campos do rascunho. Exige modo igual e cálculo válido; entradas idênticas não gravam. Pode alterar formato/densidade ou proporção/total/unidade no mesmo modo. Funciona com dez registros, sem criar espaço por exclusão. Atualiza opções e limpa comparação antiga pelo render existente.

Aceitação: uso/revestimento e componentes restauram/recalculam os valores novos após refresh; outro registro e modo em edição preservados; cancelamento/modo diferente/valor inválido/entradas idênticas não gravam; quota permite retry sem perda; duas abas com Web Lock real recusam versão antiga e permitem retry explícito. Ação bloqueada no estado ocupado existente e usa persist sem protocolo novo. Quatro cenários novos, total 75; os 71 anteriores mantidos. Somente quota simulada; UI/diálogos/storage/lock reais no Chrome isolado. Não valida outros escritores, dispositivos, navegadores, file:// ou Tray. Sem backend Java/dependência/serviço novo ou dado real. Resultado/logs finais no PR #2/Actions.

## QA-CALC-002 — intermediários numéricos dos componentes
Reconfirmado: proporções equivalentes a 1:1 e 3:1 eram recusadas quando a soma/produto intermediário transbordava; produto muito pequeno também podia zerar antes da divisão. O cálculo agora reescala a proporção apenas nesse caminho, mantendo a aritmética anterior para resultados já válidos. B continua sendo total menos A e ambos devem ser positivos e finitos.

Aceitação: proporção 1e308:1e308 funciona nas três unidades; 3e307:1e307 com total 400 calcula 300/100 e pode salvar, comparar e restaurar; 1e-200:1e-200 com total 1e-200 permanece positivo internamente; divisão de 5e-324 igualmente continua recusada. Três cenários Selenium novos, 78 no total, sem alterar asserções anteriores. Não muda precisão de exibição, conversão de unidades, schema, armazenamento ou protocolos. Continua usando Number binário, sem garantia de precisão arbitrária. UI/storage reais em Chrome isolado; sem backend Java ou integração Tray.

## QA-CALC-003 — Densidade inválida substituída silenciosamente por 1,1
Reconfirmado em 18d7a62: snapshot de uso trocava NaN/zero/negativo por 1,1. Assim apagar ou invalidar a densidade mantinha uma massa calculada e permitia salvar/atualizar entradas com valor diferente do campo. Funções reais isoladas confirmaram três entradas inválidas aceitas com densidade 1,1.

Correção: snapshot conserva o valor informado para o validador positivo/finito existente. Densidade inválida mostra — e recusa salvar/atualizar sem alterar campos ou registros. O padrão inicial 1,1 do HTML permanece; valores positivos anteriormente aceitos e fórmulas não mudam. Ajuda e rótulo associado esclarecem o campo. Não acrescenta inferência física nem muda os limites HTML existentes.

Aceitação: zero nos seis formatos, negativo e campo vazio não calculam nem salvam; corrigir recupera. Registro anterior/rascunho preservados após recusa de salvar/atualizar; atualização válida persiste e restaura densidade 1,3 com resultado de referência. Componentes continuam independentes da densidade de uso. Três novos Selenium (81 no total), sem alterar asserções dos 78 anteriores; Backspace real para campo vazio, sem substituir handler. Servidor/fixture/dependências/armazenamento e protocolo de abas intactos. Sintaxe/diff e funções isoladas locais aprovados; resultado/logs integrais no PR #2/Actions.

Limites: não valida densidade física, outros navegadores ou integração Tray. Não há backend Java, migração, serviço/dependência nova ou dados reais. Formato salvo atual permanece version:1; registros anteriores válidos não são reescritos. Branch feat/simulacoes-salvas dependente do PR #1 aberto, fora da main, sem merge/force-push.

## QA-CALC-004 — Produto intermediário perde massa representável
Reconfirmado em c72b771: molde retangular com dimensões 1e103 resulta em volume infinito antes de dividir por 1000; dimensões 1e-200/1e-200/1e200 zeram o primeiro produto. Ambos retornavam null, apesar de massas finais representáveis. Correção mantém a aritmética direta quando positiva/finita e usa somente no caminho inválido fatores geométricos/da densidade/conversão balanceados entre menores e maiores, evitando intermediários desnecessários. Preserva fórmulas dos seis formatos, unidades, validações, precisão visual e armazenamento. Não usa logaritmos nem precisão arbitrária.

Três novos Selenium (84 no total, 81 anteriores intactos): seis formatos com intermediários grandes e referências independentes; salvar/comparar/restaurar massas grandes mantendo entradas/registros; produto pequeno representável e rejeição de resultado grande/pequeno fora do Number, com recuperação normal. Somente Code da massa mudou na aplicação; servidor/fixtures/suporte/dependências e protocolo de persistência intactos. Sintaxe/verificação isolada antes/depois/diff locais; conferir Actions/logs no PR #2 antes de declarar aprovado.

Limites: medidas extremas são vetores numéricos, não receitas físicas; Number binário e arredondamento visual existentes continuam. Outros navegadores/Tray e densidade física não validados. Sem backend Java existente, migração/serviço/dependência nova ou dado/credencial real. Mesma branch feat/simulacoes-salvas dependente do PR #1 aberto, fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.

## Comparação explícita de componentes em g e kg
Entrega: seletor opcional de unidade comum somente para comparar componentes em massa. Padrão Manter unidades salvas conserva a regra anterior de exigir unidade igual. Selecionar g ou kg converte somente o total consultado (1 kg = 1.000 g) e recalcula A/B com as proporções e o helper existentes. Mostra unidades originais, unidade comum na legenda e valores na unidade escolhida. Modo uso permanece em kg, sem aplicar esse seletor. Não converte ml em massa nem assume densidade.

Aceitação: 300 g em 2:1 e 0,6 kg em 3:1 comparam como 300/600 g, A 200/450 g e B 100/150 g; em kg mostram os mesmos valores convertidos. Mudar unidade limpa a tabela antiga até comparar novamente. Padrão continua recusando g/kg misturados; ml misturado ou com conversão de massa selecionada é recusado, e retornar ao padrão permite comparar ml/ml. Conversão com resultado não representável é recusada sem tabela obsoleta; outra unidade permite recuperação. Mantém IDs/nomes/entradas/ordem, formulário e nome do rascunho; não grava Storage nem converte registros salvos.

Três Selenium novos, total 87, mantendo os 84 anteriores intactos. Referências independentes para totais/A/B, dados completos de armazenamento e campos antes/depois; grande/pequeno são vetores numéricos, não medidas físicas. Sintaxe e 27 comparações isoladas do helper real confirmam comportamento original preservado; casos de conversão e recusa verificados localmente. Resultado integral/logs devem ser conferidos no Actions/PR #2 antes de declarar aprovado.

Limites: conversão somente de massa g/kg para consulta, com Number e arredondamento visual existentes; sem ml/massa, precisão arbitrária, outros navegadores ou integração Tray. Sem backend Java existente, novo protocolo/schema, migração, serviço/dependência ou dado real. Mesma branch feat/simulacoes-salvas, base qa/test-automation e PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## Baixar a comparação exibida em TXT
A tabela comparativa agora oferece Baixar comparação (.txt) somente após uma comparação válida. Solicita comparacao-resina.txt UTF-8 com legenda, nomes literais, entradas e resultados formatados como na tabela, incluindo unidade original/comum quando escolhida. É consulta humana, não arquivo de importação; o JSON de cópia/importação continua separado. Não relê/grava Storage nem modifica formulário, lista ou tabela ao baixar.

Trocar seleção/unidade, atualizar lista ou invalidar a comparação limpa o texto exportável e desabilita a ação, evitando baixar a tabela anterior. A ação também bloqueia durante gravações. Falha de criação da URL mantém tabela/dados, informa erro e permite retry. A mensagem afirma download solicitado; a aplicação não garante conclusão do arquivo.

Três Selenium novos, 90 previstos, mantendo os 87 anteriores e suas asserções, suporte/servidor/fixtures/dependências. Arquivos são realmente baixados pelo Chrome no diretório isolado já existente e lidos integralmente pelo Node: uso com nomes literais/acento e rascunho preservado; componentes g/kg com resultados independentes nas duas unidades e invalidação; falha de URL/retry/atualização da lista. Storage/campos completos e zero operações de escrita são conferidos. Somente createObjectURL é injetado no negativo; sucesso não usa mock de download. Sintaxe e sonda da ação real verificadas; conferir Actions/logs antes de declarar aprovado.

Limites: TXT preserva formatação/arredondamento da comparação, não acrescenta precisão nem importa dados. UI/Storage/download reais no Chrome isolado, sem Tray/checkout, outros navegadores, file://, backend Java existente, serviços/dependências novos ou dados reais. Concorrência/protocolo de gravação e formato version:1/items permanecem. Mesma branch feat/simulacoes-salvas/PR #2 dependente do PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## QA-CALC-005 — Subtração apaga componente menor representável
Reconfirmado em 691cb30: proporção 1e16:1 com total 1e16 retorna null porque total menos A arredonda B para zero; a proporção inversa já calcula a parcela 1. O mesmo ocorre com B=1e-100 e total/A=1e300. São vetores numéricos, não proporções físicas recomendadas.

Correção somente quando B por subtração não é positivo/finito: calcula sua parcela com proporção reescalada; se a razão zera antes da multiplicação, tenta a ordem equivalente total/escala vezes B. Obtida parcela válida, recompõe A por diferença. Mantém integralmente o caminho anterior quando ambos já são válidos, as validações de entrada e a recusa de componentes realmente não representáveis.

Aceitação: dois Selenium novos, 92 previstos com os 90 anteriores intactos. Conferem ambas as orientações em g/ml/kg, parcela 1 com referências independentes, salvar/comparar/restaurar sem mudar entradas/registros, parcela muito pequena salva apesar do arredondamento visual e recusa de 5e-324 dividido igualmente. Sintaxe e funções reais isoladas verificadas; 272 resultados positivos da grade anterior permaneceram idênticos e 146 vetores antes recusados foram recuperados. Não altera precisão visual/percentual, fórmulas de uso, schema/protocolo de armazenamento, suporte/fixtures/dependências ou asserções anteriores. Resultado/logs integrais no Actions/PR #2 antes de declarar aprovado.

Limites: Number binário continua sujeito a arredondamento; porcentagem/quantidade muito pequena pode aparecer como 0,0 na precisão visual existente. Não é precisão arbitrária nem validação de proporção/densidade física. Sem backend Java, migração/serviço/dependência nova, dado real, integração Tray ou outros navegadores. Mesma branch feat/simulacoes-salvas, dependente do PR #1 aberto, fora da main e sem merge/force-push.

## Buscar simulações por nome e modo
A lista salva passa a oferecer busca por nome e filtro por uso/componentes, com interseção, contagem e limpeza que foca a busca. Comparação/opções/TXT continuam usando todos os registros, sem serem invalidados por uma projeção da lista. Busca ignora caixa, acentos compostos/decompostos e espaços nas bordas; nomes/dados permanecem literais. Sem correspondência informa estado próprio, distinto de armazenamento sem registros.

Ações continuam ligadas ao ID do registro. Renomear/remover/gravar/atualizar a lista reaplica os filtros atuais; as invalidações da comparação por alteração de dados continuam como antes. Filtros não são persistidos, não leem/gravam Storage por si e não mexem no cálculo ou nome do rascunho. Durante gravação/leitura de importação, os três controles ficam bloqueados e handlers recusam redesenhar, preservando o bloqueio das ações existentes.

Aceitação: três Selenium novos, 95 previstos, mantendo os 92 anteriores. Cobrem busca/mode/contagem/vazio/limpeza/foco, texto literal, comparação/TXT/opções e campos preservados; restauração/renomeação/refresh/remoção correta por ID na lista filtrada; Web Lock real mantendo controles bloqueados até a gravação confirmar, filtro e dados anteriores preservados. Conferem armazenamento completo e operações de escrita. Suporte/fixtures/servidor/dependências e asserções anteriores intactos. Sintaxe e sete verificações do render real com DOM mínimo aprovadas; conferir Actions/logs no PR #2 antes de declarar aprovado.

Limites: filtro somente de nome/modo na lista em memória, com até dez registros. Não cria sincronização automática com outra aba, novo protocolo/schema, índice/banco ou busca em resultados/medidas. Storage/lock/UI reais no Chrome isolado; sem Tray/checkout, outros navegadores, file://, backend Java existente, serviço/dependência ou dado real. Mesma branch feat/simulacoes-salvas, dependente do PR #1 aberto e fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.

## Ordenar a lista de simulações por nome
A lista salva oferece Ordem salva (padrão) ou Nome (A–Z). Nome usa comparação pt-BR sem distinguir caixa/acentos, com números em ordem natural (2 antes de 10); nomes equivalentes mantêm sua ordem relativa salva. A ordenação atua sobre uma cópia da projeção filtrada, sem alterar registros, ordem persistida, opções/seleção/tabela de comparação ou TXT.

Combina com nome/modo; Limpar filtros conserva a ordem escolhida e foca a busca. Salvar/renomear/remover/atualizar lista reaplicam a ordenação atual; ações permanecem por ID. Recarregar volta à Ordem salva, sem gravar preferência. Durante gravação/importação, o seletor fica desabilitado e o handler não redesenha a lista.

Aceitação: três Selenium novos, 98 previstos com os 95 anteriores intactos. Cobrem ordem padrão/natural/acento, filtros/vazio/limpeza, comparação/TXT/rascunho e Storage íntegros; restauração/renomeação/refresh/remoção por ID; Web Lock real bloqueando seletor até confirmar e reaplicando projeção sem reordenar armazenamento. Suporte, fixtures, servidor, dependências e asserções anteriores intactos. Quatro casos do render real com DOM mínimo aprovados (ordem, equivalência, interseção/vazio e imutabilidade), além da sintaxe; conferir regressão integral/logs no Actions/PR #2 antes de declarar aprovado.

Limites: lista local de até dez registros; não cria timestamp, não ordena por resultado e não persiste preferência. Sem schema/protocolo/migração novos, sincronização automática, backend Java existente, Tray/checkout, outro navegador, serviço/dependência ou dados reais. UI/Storage/Web Lock/download reais no Chrome isolado; concorrência e protocolo de escrita preservados. Mesma branch feat/simulacoes-salvas dependente do PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## Inverter os lados da comparação
A ação Inverter simulações troca primeira/segunda e recalcula pelo comparador existente, incluindo tabela e TXT. Conserva unidade comum escolhida, filtros/ordem da lista, campos/nome do rascunho e todos os registros. Não restaura simulação nem lê/grava Storage. Dois cliques retornam à orientação original.

Seleção incompleta ou repetida mantém os seletores e apresenta a validação existente sem tabela/TXT antigos. Par de modos/unidades incompatíveis continua recusado pelo comparador, sem conversão ml/massa. Durante gravação/leitura de importação, botão e handler ficam bloqueados; retorno libera a ação sem reutilizar texto de comparação invalidado pela gravação.

Aceitação: três Selenium novos, 101 previstos mantendo os 98 anteriores intactos. Uso com nomes literais percorre teclado, inversão/retorno e dois TXT reais completos, preservando projeção/campos/Storage. Componentes g/kg verificam resultados numéricos independentes nas duas unidades comuns e recusas ml/repetido/incompleto sem exportação obsoleta. Web Lock real mantém seletores/tabela antes da confirmação, recusa click despachado durante espera e permite inversão após salvar. Suporte, fixtures, dependências, fórmulas, schema/protocolo e asserções anteriores intactos; conferir regressão integral e logs no Actions/PR #2.

Limites: projeção local de registros carregados, até dez simulações; sem sincronização automática, precisão arbitrária, integração Tray/checkout, backend Java existente ou outros navegadores. Storage/Web Lock/UI/download reais em Chrome isolado; consulta não muda o protocolo de escrita nem resolve novos conflitos entre abas. Sem dado real, migração ou serviço/dependência nova. Mesma branch feat/simulacoes-salvas, dependente do PR #1 aberto e fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.

## Duplicar simulação sem restaurar o cálculo
A ação Duplicar em cada registro propõe Cópia de + nome (até 60 caracteres), pede nome textual não vazio e cria novo ID com as mesmas entradas do snapshot salvo. Não usa os campos atuais, não restaura a simulação, não altera o original nem outros registros. A cópia entra no início da ordem salva e reaplica filtros/ordenação atuais. Usa copyItem/persist e o mesmo schema/protocolo de revisão/Web Lock, limite de dez e tratamento de falha. A comparação é invalidada como nas outras gravações; seleções válidas e unidade comum continuam.

Cancelar ou nome inválido não escreve; limite é conferido antes do diálogo. Gravação rejeitada mantém registros e campos e permite repetir; mudança de revisão antes da escrita recarrega a lista sem sobrescrevê-la. Ações de duplicação ficam desabilitadas e o handler recusa eventos durante gravação/importação. Não sincroniza automaticamente outras abas.

Aceitação: três Selenium novos, 104 previstos, mantendo os 101 anteriores intactos. Uso com nome literal e campos atuais diferentes comprova cópia do snapshot salvo, ID único, registro original/filtros/ordem/rascunho intactos, invalidação de comparação e recarga. Componentes cobrem cancelamento, nome vazio/longo, erro de Storage/recuperação e limite dez. Web Lock real cobre bloqueio de evento despachado e revisão externa controlada antes de liberar a gravação. Suporte/fixtures/dependências, fórmulas e asserções anteriores intactos; conferir execução/logs integrais no Actions/PR #2.

Limites: até dez registros locais; UI/Storage/Web Lock reais em Chrome isolado, falha de quota injetada só no negativo e revisão externa preparada no Storage isolado. Sem backend Java existente, Tray/checkout, serviço/dependência nova, migração, dado real ou mensagem externa. Outros navegadores/file:// e sincronização automática seguem pendentes. Branch feat/simulacoes-salvas, dependente do PR #1 aberto, fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.


## Baixar JSON de uma única simulação
Baixar JSON em cada registro solicita simulacao-resina.json UTF-8 com version:1/items e somente aquele ID/nome/snapshot reconhecido. Compatível com Importar cópia existente, sem incluir outras simulações ou resultados prontos. Usa a lista carregada em memória, não os campos atuais nem uma nova leitura de Storage; atualizar lista continua explícito para receber alterações externas. Não é uma cópia completa para recuperar armazenamento inválido: Baixar cópia local mantém seu fluxo anterior.

Download não restaura, grava, renomeia ou altera filtros/ordem/comparação/TXT/rascunho. Erro de criação/solicitação informa falha, mantém dados e permite repetir. Link temporário é removido e URL é liberada. Botão/handler ficam bloqueados durante gravação ou leitura de importação, como as outras ações.

Aceitação: três Selenium novos, 107 previstos com os 104 anteriores intactos. Uso com nome literal e rascunho diferente baixa JSON real com getItem negado, zero leituras/escritas, comparação/filtros/ordem/rascunho preservados. Componentes g/ml/kg baixam snapshots literais; arquivo realmente baixado é reimportado após remover só seu registro e repetir não duplica, com recálculo de referência. Falha de URL/recuperação, Web Lock real e leitura local de importação retida verificam bloqueio de eventos e retomada, sem downloads/escritas indevidos. Suporte, fixtures, fórmulas, schema/protocolo e dependências intactos; conferir resultado/logs integrais no Actions/PR #2.

Limites: cópia do registro na lista carregada, que pode estar desatualizada até Atualizar lista salva; não sincroniza outras abas ou garante conclusão do download. UI/Storage/Web Lock/downloads reais em Chrome isolado; falhas negativas e retenção de File.text controladas só nos testes. Até dez registros, sem backend Java existente, Tray/checkout, outros navegadores/file://, dado real, serviço/dependência nova ou migração. Branch feat/simulacoes-salvas dependente do PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## Comparar simulação salva com o cálculo atual
Comparar primeira com cálculo atual usa a primeira simulação selecionada e um snapshot dos campos atuais, sem salvar, restaurar, duplicar ou ler Storage. A segunda coluna e o TXT identificam Cálculo atual (não salvo); o segundo seletor salvo permanece intacto. Mesmos validadores, fórmulas, modo/unidades e conversão opcional g/kg da comparação existente; ml continua sem conversão em massa.

Alterar entradas, formato, modo ou restaurar uma simulação invalida essa comparação e seu TXT. Seletores/unidade/atualização de lista mantêm a invalidação existente; filtros/ordem de lista não a alteram. Comparar duas salvas continua independente dos campos atuais. Inverter fica desabilitado somente enquanto a tabela usa o cálculo atual, com guarda no handler; comparar duas salvas o reabilita. Nome do rascunho não participa da coluna atual e permanece inalterado. Botão/handler novos ficam bloqueados durante gravação ou leitura de importação.

Aceitação: três Selenium novos, 110 previstos com os 107 anteriores e asserções intactos. Uso com nome literal/teclado, comparação/TXT UTF-8 real, Storage getItem negado e zero leituras/escritas, filtros/ordem/seletores/campos preservados; g/kg com referências independentes, inválidos/modos/ml/ausência e recuperação; invalidação por campo/modo/formato/restauração, Web Lock real e File.text controlado para importação com cancelamento e retomada. Suporte, fixtures, dependências, schema/protocolo e fórmulas de mass/components/snapshot/validSnapshot intactos. Sintaxe aprovada; comparação real isolada manteve comportamento/TXT entre salvas e aprovou uso, conversão, recusas, invalidação e guardas sem Storage. Conferir regressão integral/logs no Actions/PR #2 antes de declarar aprovado.

Limites: snapshot local dos campos na hora da consulta e simulação da lista carregada, possivelmente desatualizada até Atualizar lista salva. Até dez registros locais; não salva automaticamente o cálculo atual ou importa o TXT. Number/arredondamento existentes, sem validação física ou precisão arbitrária. Chrome isolado, Storage/UI/Web Lock/download reais; falhas negativas e retenção de File.text controladas só nos testes. Sem backend Java existente, Tray/checkout, outros navegadores/file://, migração, dado real, serviço/dependência nova ou mensagem externa. Branch feat/simulacoes-salvas, base qa/test-automation e dependente do PR #1 aberto, fora da main e sem merge/force-push.


## Diferenças opcionais da comparação
Mostrar diferenças (segunda − primeira) acrescenta resumo na tela e no TXT quando a comparação é válida. Uso mostra a diferença de quantidade em kg; componentes mostram total/A/B na unidade já validada (original igual ou comum g/kg). ml só é comparado com ml, nunca convertido em massa. Usa números recalculados dos snapshots, não o texto arredondado da tabela. Mantém a precisão visual existente; diferenças menores que a precisão mostram zero sem sinal, sem afirmar igualdade das entradas.

Opção inicia desligada e mantém tabela/TXT anteriores idênticos. Mudar opção limpa comparação/TXT e exige comparar novamente. Inverter troca os sinais; cálculo atual continua identificado como não salvo e editar campos invalida seu resumo. Filtros/ordem de lista preservam a comparação. Durante gravação/importação, checkbox e handler ficam bloqueados. Não grava, restaura, lê Storage ou modifica campos/registros ao consultar.

Aceitação: três Selenium novos (113 previstos, 110 anteriores intactos) cobrem uso/sinais/igualdade/TXT real/teclado com getItem negado e zero escritas, preservação de filtros/rascunho; g/kg com referências independentes, recusa ml/massa e ml/ml com cálculo atual; zero arredondado/edição e bloqueio em Web Lock real. Sintaxe JS/specs aprovada. Comparador real com DOM mínimo preservou padrão anterior/tabela/TXT e validou diferenças/sinais/zero/g/kg/ml/recusas/atual sem Storage; não constitui navegador. Funções positive/mass/components/snapshot/validSnapshot e comparisonValues intactas, sem mudar fórmulas, schema/protocolo, suporte/fixtures ou dependências. Conferir regressão integral/logs no Actions/PR #2.

Limites: diferença numérica de quantidades, sem diferença percentual, recomendação física ou precisão arbitrária. Usa lista carregada e cálculo atual na hora da consulta, sem sincronização automática. Number/arredondamento existentes; UI/Storage/Web Lock/download reais no Chrome isolado, falhas negativas só nos testes. Sem backend Java existente, Tray/checkout, outros navegadores/file://, migração, dado real, serviço/dependência nova ou mensagem externa. Branch feat/simulacoes-salvas dependente do PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.


## 14/12/2026 — Percentuais opcionais na comparação
Entrega: opção desligada por padrão, independente de diferenças absolutas, para percentuais relativos à primeira simulação na tela/TXT. Supre o limite histórico “sem diferença percentual” acima. Mantém as fórmulas e os snapshots; só projeta quantidades já recalculadas na unidade validada. Inversão troca a base, não apenas o sinal. Arredondamento a duas casas, zero sem sinal; razão fora de Number é “não representável”. ml nunca vira massa.

Aceitação: três Selenium novos, 116 previstos, preservando literalmente os 113 anteriores; teclado, TXT real/padrão, +100/−50/zero, proporções distintas +100/+50/+200 e inversas −50/−33,33/−66,67 em g/kg, ml/ml, recusa ml/massa, Storage negado/zero escritas, campos/filtros preservados, edição do cálculo atual e Web Lock real bloqueando checkbox/handler. Sintaxe aprovada e quatro verificações isoladas do helper real, com mass/components matemáticos substitutos, incluindo overflow; não constituem execução Chrome. Resultado integral/logs no Actions e PR #2.

Limites: Number/precisão visual existentes, sem recomendação de mistura ou precisão física. Consulta usa lista carregada, não sincroniza abas. UI/Storage/download/Web Lock reais no Chrome isolado; sem backend Java, Tray/checkout, outros navegadores, produção ou serviços novos. Branch feat/simulacoes-salvas com base qa/test-automation, dependente do PR #1 aberto, sem integração na main. Próximas entregas: manter regressão e avaliar demais lacunas reais antes de editar. Sem merge automático ou mudança de horários.


## 15/12/2026 — Limpar comparação
A ação Limpar comparação zera primeira/segunda seleção, tabela e TXT preparado e devolve foco à primeira simulação. Preserva unidade comum, opções de diferenças/percentuais, filtros/ordem da lista, registros e cálculo/nome atuais. Usa a invalidação existente, inclusive liberando o estado de comparação com cálculo atual. Não lê/grava Storage nem baixa arquivo. Durante gravação ou leitura de importação, botão e handler ficam bloqueados; a ação retorna ao encerrar.

Aceitação: três Selenium novos, 119 previstos, com os 116 anteriores literalmente preservados. Cobrem teclado/foco e TXT antigo bloqueado, consulta com leitura de Storage negada/zero escritas, rascunho e filtros intactos, limpeza repetida/seleção incompleta e recuperação, componentes g/kg com opções preservadas e bloqueio em Web Lock real/leitura File.text retida com importação cancelada. Sintaxe aprovada e quatro verificações locais do handler real com DOM mínimo (sem navegador). Conferir execução integral e logs no Actions/PR #2.

Limites: Chrome isolado, Storage/Web Lock e downloads reais; falha de leitura e retenção de File.text controladas só nos testes. Não sincroniza outras abas nem muda fórmulas, schema/protocolo, suporte, fixtures ou dependências. Sem backend Java compatível, Tray/checkout, outros navegadores, migração, produção ou serviços novos. Branch feat/simulacoes-salvas → qa/test-automation, dependente do PR #1 aberto e fora da main; sem merge automático.


## 16/12/2026 — Rótulos associados aos campos do cálculo
Defeito reconfirmado na marcação: os doze campos de medidas tinham rótulos visuais sem for; proporções A/B usavam divs, e quantidade/unidade também não tinham associação. Os controles ficavam sem nome acessível derivado desses textos e clicar neles não transferia foco ao campo. Agora cada rótulo usa o ID existente; A/B usam label nativo com o estilo em bloco preservado. Nenhum cálculo, valor, ID, schema ou handler foi alterado.

Aceitação: nos seis formatos, cada medida tem nome acessível com sua unidade cm/mm, uma associação nativa e foco por clique, sem alterar entradas, resultado ou armazenamento. A/B, total e unidade também têm nome/foco; presets, g/kg, salvamento e restauração preservam resultados independentes conhecidos. Dois Selenium novos, 121 previstos, com os 119 anteriores literalmente intactos. Conferir resultado integral e logs no Actions/PR #2.

Inspeção numérica anterior a esta entrega: uma suspeita de perda da parcela A em proporções extremas não se confirmou; quatro exemplos representáveis e onze referências/recusas mantiveram o comportamento existente. A tentativa de ajuste foi descartada e calc.js permanece idêntico ao SHA anterior. Não há novo backend Java compatível. Limites: nome acessível e foco pelo WebDriver no Chrome, sem sessão com leitor de tela, outros navegadores ou integração Tray/checkout. Dados fictícios e Storage em origem isolada; sem produção ou serviço/dependência nova. Branch feat/simulacoes-salvas → qa/test-automation, PR #2 dependente do #1 ainda aberto; fora da main.


## 17/12/2026 — Exportação da lista visível

Baixar lista visível gera uma cópia JSON no esquema de importação existente, na ordem exibida após busca e filtros. Uma lista vazia informa que não há registros para baixar. O novo cenário Selenium verifica o arquivo, a ordem e a preservação dos registros e do cálculo em edição.


## Copiar comparação como texto (18/12/2026)

O botão Copiar comparação usa o mesmo texto do download TXT, incluindo diferenças e percentuais quando exibidos. Fica disponível com uma comparação pronta e volta a ficar indisponível ao limpar ou invalidar a tabela. Se a área de transferência falhar, a interface oferece o download TXT. O cenário Selenium compara os dois conteúdos com um adaptador de clipboard e confere a preservação dos dados.


## Filtrar simulações salvas por formato (19/12/2026)

A lista pode ser filtrada por formato de uso de resina, em combinação com nome e modo. Em Componentes A:B, o formato é pausado e volta a valer ao sair do modo. Limpar filtros restaura todos os formatos. O JSON da lista visível usa a mesma consulta, sem mudar a comparação ou os registros.


## 24/12/2026 — Conclusões obsoletas da cópia da comparação
Reconfirmado com copyComparison real e clipboard fictício: duas cópias do mesmo texto concluídas fora de ordem permitiam que a falha antiga substituísse o sucesso mais recente. A igualdade do texto não identifica a tentativa. Agora cada cópia captura uma revisão; limpar/recomparar e exportar TXT também invalidam conclusões antigas. Só a tentativa vigente pode publicar seu resultado, mantendo as guardas de texto/gravação existentes.

Aceitação: três Selenium novos cobrem sucesso/falha mais recentes em ambas as ordens, recomparação de texto idêntico após limpeza, download TXT real, tabela/filtros/cálculo e Storage preservados. Os 128 cenários anteriores permanecem. Clipboard é controlado explicitamente; UI/Storage/download são reais no Chrome isolado. Não altera fórmulas, formato salvo, dependências ou integração Tray/checkout. Reproduzir cd qa && npm install && npm test; conferir Actions/logs no PR #2. Sem backend Java, dados reais ou envio externo; não valida clipboard/permissões do sistema ou outros navegadores.


## 25/12/2026 — Ordenar simulações pela quantidade de resina
A lista oferece menor/maior quantidade de resina para simulações de uso, recalculando kg com mass e as entradas salvas. Componentes A:B ficam no fim na ordem salva, inclusive quando filtrados, sem converter g/ml/kg. Empates conservam a ordem salva. Combina nome/modo/formato/unidade; limpar filtros mantém a ordenação e recarregar volta à ordem salva. Editar o rascunho não altera a classificação; atualizar um registro confirmado reaplica a consulta.

Aceitação: dois Selenium novos (133 previstos, 131 anteriores e asserções intactos) cobrem diferentes formatos, empates, componentes, interseção, nomes literais, comparação/campos preservados, JSON na ordem visível, ausência de escritas de consulta, atualização cancelada/confirmada e recarga. Sintaxe e consulta/função mass reais com DOM mínimo aprovadas localmente; conferir resultado integral/logs no Actions/PR #2.

Limites: usa Number e precisão existentes para ordenar entradas salvas, sem recomendação física ou garantia de estoque. Não muda fórmulas, snapshots, protocolo, suporte, dependências ou sincronização. Chrome/Storage/download reais em origem isolada, sem backend Java, Tray/checkout, outros navegadores, produção ou serviços externos. Branch feat/simulacoes-salvas para qa/test-automation, PR #2 dependente do #1 aberto, fora da main.


## 26/12/2026 — Ordenar nomes de Z–A

A lista salva oferece Nome (Z–A), usando a mesma comparação pt-BR, sem diferenciar acentos/caixa e com números naturais de A–Z. Empates conservam a ordem salva; não inverte um array pronto, o que inverteria empates. Combina filtros e exportação visível. Limpar filtros mantém a ordenação; recarga retorna à ordem salva. Não modifica registros, comparação ou cálculo atual.

Aceitação: um Selenium novo cobre nomes com números, empates, marcação literal, filtros combinados/vazio/limpeza/foco, JSON na ordem visível, comparação/campos/Storage intactos e recarga; 134 previstos com os 133 anteriores preservados. Sintaxe e sonda local da comparação numérica/estável aprovadas; conferir Actions/logs no PR #2 antes de declarar regressão aprovada.

Limites: Chrome/Storage/download isolados e dados fictícios; sem backend Java, Tray/checkout, outros navegadores ou serviço novo. Não muda fórmulas/snapshots/dependências. Branch feat/simulacoes-salvas para qa/test-automation, dependente do PR #1 aberto; fora da main.


## 27/12/2026 — Corte do nome sem dividir emoji

O nome sugerido Cópia de + nome era cortado com slice(0,60), podendo separar um par UTF-16. Reproduzido com nome válido de 50 letras + emoji: sugestão terminava em D83D isolado. Agora o corte percorre pontos de código e para antes de exceder 60 unidades UTF-16. O mesmo helper atende o corte do nome ao salvar. Não repara strings já malformadas nem redefine o limite, os registros ou as validações de renomeação/importação.

Aceitação: um Selenium novo duplica pelo diálogo nativo aceitando a sugestão, verifica nome sem unidade isolada, snapshot/original/cálculo preservados e recarga; os 134 anteriores permanecem, 135 previstos. Sintaxe e reprodução local do corte aprovadas; conferir Actions/logs no PR #2. Chrome isolado, sem backend Java, Tray/checkout, migração, dependência ou serviço novo. Branch feat/simulacoes-salvas para qa/test-automation, PR #1 aberto; fora da main.


## 28/12/2026 — Novos nomes sem conteúdo

Criação, renomeação e duplicação recusam nomes compostos só por espaços, controles, formatação ou Unicode ignorável. trim aceitava U+200B/U+FE0F/U+3164. Nome vazio ao criar mantém o título padrão existente. Nomes com conteúdo ficam literais; limite/corte anteriores preservados. Não altera registros antigos ou o parser de importação.

Aceitação: um Selenium novo cobre três invisíveis nas três ações sem escritas e recuperação com nome literal incluindo emoji/ignorável, snapshot/original e recarga preservados. Os 135 anteriores permanecem; 136 previstos. Sintaxe e reprodução local aprovadas; conferir Actions/logs no PR #2. Chrome/Storage isolados, sem backend Java, Tray/checkout, migração ou dependência nova. Branch feat/simulacoes-salvas para qa/test-automation, PR #1 aberto; fora da main.


## 29/12/2026 — Limpeza após falha no início da cópia local

exportSaved removia o link oculto só depois de click; se o clique lançasse erro, revogava a URL e mantinha o elemento anexado. Reproduzido no método real com DOM mínimo: um link restante antes e nenhum depois. A remoção passa a finally, cobrindo sucesso/falha, sem alterar o conteúdo bruto da cópia, inclusive lista inválida, a leitura do Storage ou as mensagens existentes. As outras exportações já têm sua própria limpeza.

Aceitação: dois Selenium novos para lista válida/inválida, 138 previstos com os 136 anteriores intactos. Duas falhas injetadas por caso conferem zero links restantes, uma revogação por tentativa, rascunho/filtros/comparação/controles e Storage sem alterações; retry com download real preserva exatamente o texto bruto. Sintaxe e sonda local do método real; conferir regressão integral e logs no Actions/PR #2.

Limites: falha no clique é controlada explicitamente, sem alegar bloqueio real do navegador. Chrome/Storage/download em origem isolada, sem backend Java, Tray/checkout, migração, dependência nova ou serviço externo. Não repara a cópia inválida. Branch feat/simulacoes-salvas para qa/test-automation, dependente do PR #1 aberto; fora da main.


## 30/12/2026 — Novos nomes com UTF-16 incompleto

A validação compartilhada de criação/renomeação/duplicação recusa surrogates isolados: eram aceitos e mudavam para U+FFFD ao codificar cópia UTF-8. Não repara texto, altera registros antigos/importação, limite, fórmulas ou snapshots. Pares completos e U+FFFD literal continuam válidos.

Aceitação: um Selenium novo verifica seis recusas nas três ações sem escritas, registros/cálculo preservados e recuperação literal com persistência/recarga. Retorno de prompt malformado é controlado explicitamente, pois WebDriver não transporta surrogates isolados; ações passam pelos handlers reais. Os 138 cenários anteriores permanecem, 139 previstos. Sintaxe aprovada; sonda local reproduziu quatro aceitações com perda em UTF-8 e conferiu quatro recusas/quatro positivos. Conferir Actions/logs.

Chrome/Storage isolados, sem backend Java, Tray/checkout, outros navegadores, migração, serviço ou dependência nova. Branch feat/simulacoes-salvas para qa/test-automation, PR #2 depende do #1 aberto; fora da main.


## 31/12/2026 — Colisão de IDs ao criar simulação

saveCurrent não verificava se o ID gerado já existia; repetir relógio/aleatoriedade produzia IDs duplicados e uma lista recusada pelo parser na recarga. newSimulationId compartilha a resolução por sufixo já usada na duplicação. Mantém nomes, snapshots, limite e formato; não repara listas antigas inválidas nem garante exclusão mútua entre abas.

Aceitação: um Selenium novo controla Date.now/Math.random explicitamente, cria três simulações, duplica a terceira, confere quatro IDs únicos com sufixos, dados anteriores/cálculo preservados, quatro escritas e lista legível após recarga. Os 139 anteriores e asserções intactos; 140 previstos. Sintaxe e sonda local de colisão/quatro IDs aprovadas; conferir Actions/logs.

Chrome/Storage isolados e dados fictícios, sem backend Java, Tray/checkout, migração, serviço ou dependência nova. Branch feat/simulacoes-salvas para qa/test-automation, PR #2 depende do #1 aberto; fora da main.


## 01/01/2027 — Cancelar importação durante a leitura

Cancelar importação aparece somente enquanto o arquivo é lido. A ação invalida a tentativa, limpa o campo de arquivo e libera os controles/foco sem alterar simulações, comparação ou cálculo atual. A leitura física pode terminar depois; seu sucesso/erro não publica diagnóstico, abre confirmação, grava ou encerra uma importação mais recente. A confirmação e gravação continuam explícitas na tentativa atual, com limites/conflitos/protocolo anteriores preservados.

Aceitação: três Selenium novos cobrem cancelamento por teclado, estado/foco/controles/comparação preservados e nova gravação enquanto a leitura antiga termina ou rejeita; duas importações retidas com arquivos físicos distintos verificam que a antiga não libera os controles/campo da atual, e só a nova confirma, grava uma vez e persiste após recarga. File.text é retido explicitamente nos testes. Os 140 anteriores e asserções permanecem; 143 previstos. Conferir Actions/logs no PR #2.

Limites: cancela a publicação nesta página, sem abortar fisicamente File.text nem cancelar gravação já iniciada. Chrome/Storage/File/Web Lock isolados, dados fictícios; sem backend Java, Tray/checkout, migração, serviço/dependência nova ou envio externo. Branch feat/simulacoes-salvas para qa/test-automation, dependente do PR #1 aberto; fora da main.
